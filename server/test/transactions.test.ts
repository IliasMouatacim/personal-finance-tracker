import { describe, expect, it } from 'vitest';
import { entry, useApp } from './harness';

describe('transactions', () => {
  const { visitor, signUp } = useApp();

  it('requires a session everywhere', async () => {
    for (const path of [
      'transactions',
      'transactions/export',
      'budgets',
      'summary?month=2026-03',
    ]) {
      await visitor().get(`/api/v1/${path}`).expect(401);
    }
  });

  it('creates, edits and deletes an entry', async () => {
    const { agent } = await signUp();
    const created = await agent.post('/api/v1/transactions').send(entry()).expect(201);
    expect(created.body).toEqual({ id: expect.any(String), ...entry() });

    const changed = entry({
      description: 'Bonus',
      type: 'income',
      category: 'Salary',
      amountCents: 1,
    });
    const url = `/api/v1/transactions/${created.body.id}`;
    const updated = await agent.put(url).send(changed).expect(200);
    expect(updated.body).toEqual({ id: created.body.id, ...changed });

    await agent.delete(url).expect(204);
    await agent.delete(url).expect(404);
    await agent.put(url).send(changed).expect(404);
  });

  it.each([
    ['description', { description: '   ' }],
    ['description', { description: 'x'.repeat(201) }],
    ['amountCents', { amountCents: 0 }],
    ['amountCents', { amountCents: -5 }],
    ['amountCents', { amountCents: 10.5 }],
    ['amountCents', { amountCents: 1e15 }],
    ['type', { type: 'transfer' }],
    ['category', { category: 'Salary' }],
    ['date', { date: '2026-02-30' }],
    ['date', { date: '0001-01-01' }],
  ])('names %s when it is wrong: %j', async (field, bad) => {
    const { agent } = await signUp();
    const res = await agent
      .post('/api/v1/transactions')
      .send({ ...entry(), ...bad })
      .expect(400);
    expect(res.body.error.fields).toHaveProperty(field);
  });

  it('keeps one person’s entries out of reach of another', async () => {
    const owner = await signUp();
    const stranger = await signUp();
    const { body } = await owner.agent.post('/api/v1/transactions').send(entry()).expect(201);
    const url = `/api/v1/transactions/${body.id}`;

    await stranger.agent
      .put(url)
      .send(entry({ amountCents: 1 }))
      .expect(404);
    await stranger.agent.delete(url).expect(404);
    expect((await stranger.agent.get('/api/v1/transactions')).body.total).toBe(0);
    expect((await owner.agent.get('/api/v1/transactions')).body.items).toEqual([body]);
    await owner.agent.delete('/api/v1/transactions/not-an-id').expect(404);
  });

  it('filters, searches literally, orders newest first and pages', async () => {
    const { agent } = await signUp();
    const add = (o: Parameters<typeof entry>[0]) =>
      agent.post('/api/v1/transactions').send(entry(o)).expect(201);
    await add({ description: 'First of month', date: '2026-03-01' });
    await add({ description: 'Last of month', date: '2026-03-31' });
    await add({ description: '50% off (sale)', date: '2026-04-01', category: 'Shopping' });
    await add({ description: 'Pay', date: '2026-02-28', type: 'income', category: 'Salary' });

    const names = async (query: string) =>
      (await agent.get(`/api/v1/transactions?${query}`).expect(200)).body.items.map(
        (t: { description: string }) => t.description,
      );
    expect(await names('')).toEqual(['50% off (sale)', 'Last of month', 'First of month', 'Pay']);
    expect(await names('month=2026-03')).toEqual(['Last of month', 'First of month']);
    expect(await names('type=income')).toEqual(['Pay']);
    expect(await names('category=Shopping')).toEqual(['50% off (sale)']);
    expect(await names(`q=${encodeURIComponent('OFF (')}`)).toEqual(['50% off (sale)']);
    expect(await names('q=.*')).toEqual([]);
    expect(await names('pageSize=3&page=2')).toEqual(['Pay']);

    await agent.get('/api/v1/transactions?pageSize=5000').expect(400);
    await agent.get('/api/v1/transactions?month=2026-13').expect(400);
    await agent.get('/api/v1/transactions?q[$ne]=x').expect(200);
  });

  it('exports CSV that is quoted, exact, and safe to open in a spreadsheet', async () => {
    const { agent } = await signUp();
    await agent.post('/api/v1/transactions').send(entry({ description: '=HYPERLINK("x")' }));
    await agent
      .post('/api/v1/transactions')
      .send(entry({ description: 'Café, "to go"', date: '2026-03-16', amountCents: 5 }));
    const res = await agent.get('/api/v1/transactions/export?month=2026-03').expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text.replace(/^\uFEFF/, '')).toBe(
      [
        'Date,Description,Category,Type,Amount',
        '2026-03-16,"Café, ""to go""","Food",expense,0.05',
        '2026-03-15,"\'=HYPERLINK(""x"")","Food",expense,12.50',
        '',
      ].join('\r\n'),
    );
  });

  it('summarizes a month exactly', async () => {
    const { agent } = await signUp();
    const add = (o: Parameters<typeof entry>[0]) =>
      agent.post('/api/v1/transactions').send(entry(o)).expect(201);
    // 0.10 + 0.20 is the classic floating-point trap.
    await add({ amountCents: 10 });
    await add({ amountCents: 20, date: '2026-03-31' });
    await add({ amountCents: 500, category: 'Housing', date: '2026-03-01' });
    await add({ amountCents: 1000, type: 'income', category: 'Salary' });
    await add({ amountCents: 7, date: '2025-10-01' });
    await add({ amountCents: 9, date: '2025-09-30' });
    await add({ amountCents: 11, date: '2026-04-01' });

    const { body } = await agent.get('/api/v1/summary?month=2026-03').expect(200);
    expect(body).toEqual({
      month: '2026-03',
      incomeCents: 1000,
      expenseCents: 530,
      balanceCents: 1000 - 530 - 7 - 9 - 11,
      spendingByCategory: [
        { category: 'Housing', amountCents: 500 },
        { category: 'Food', amountCents: 30 },
      ],
      trend: [
        { month: '2025-10', incomeCents: 0, expenseCents: 7 },
        { month: '2025-11', incomeCents: 0, expenseCents: 0 },
        { month: '2025-12', incomeCents: 0, expenseCents: 0 },
        { month: '2026-01', incomeCents: 0, expenseCents: 0 },
        { month: '2026-02', incomeCents: 0, expenseCents: 0 },
        { month: '2026-03', incomeCents: 1000, expenseCents: 530 },
      ],
    });
    await agent.get('/api/v1/summary').expect(400);
  });

  it('sets, replaces, lists and removes budgets', async () => {
    const { agent } = await signUp();
    await agent.put('/api/v1/budgets/Food').send({ limitCents: 100 }).expect(200);
    await agent.put('/api/v1/budgets/Food').send({ limitCents: 250 }).expect(200);
    await agent.put('/api/v1/budgets/Salary').send({ limitCents: 1 }).expect(400);
    await agent.put('/api/v1/budgets/Food').send({ limitCents: 0 }).expect(400);
    expect((await agent.get('/api/v1/budgets')).body).toEqual([
      { category: 'Food', limitCents: 250 },
    ]);
    await agent.delete('/api/v1/budgets/Food').expect(204);
    expect((await agent.get('/api/v1/budgets')).body).toEqual([]);
  });
});

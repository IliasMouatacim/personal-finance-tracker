"use client";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from "chart.js";
import { Doughnut, Bar } from "react-chartjs-2";
import {
  formatMonth,
  monthOf,
  monthsEndingAt,
  todayLocal,
} from "@shared/dates";
import { formatMoney } from "@shared/money";
import type { Summary } from "@shared/types";
ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
);
const colors = [
  "#5d50e8",
  "#ac9ef3",
  "#d6e9a4",
  "#8aa9ca",
  "#d7a897",
  "#cbc6db",
  "#9993ac",
];
export default function SpendingChart({ summary }: { summary: Summary }) {
  const categories = summary.spendingByCategory;
  const trend = monthsEndingAt(monthOf(todayLocal()), 6).map(
    (month) =>
      summary.months.find((m) => m.month === month) ?? {
        month,
        incomeCents: 0,
        expenseCents: 0,
      },
  );
  return (
    <div>
      <h3 className="text-xs muted mb-5">SPENDING BY CATEGORY · ALL TIME</h3>
      {categories.length ? (
        <>
          <div className="h-52">
            <Doughnut
              aria-label="Expenses by category"
              role="img"
              data={{
                labels: categories.map((c) => c.category),
                datasets: [
                  {
                    data: categories.map((c) => c.amountCents / 100),
                    backgroundColor: colors,
                    borderWidth: 0,
                    hoverOffset: 5,
                  },
                ],
              }}
              options={{
                maintainAspectRatio: false,
                cutout: "75%",
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    callbacks: {
                      label: (ctx) =>
                        `${ctx.label}: ${formatMoney(categories[ctx.dataIndex].amountCents)}`,
                    },
                  },
                },
              }}
            />
          </div>
          <div className="chart-summary">
            {categories.map(({ category: name, amountCents }, i) => (
              <span key={name}>
                <i
                  className="chart-dot"
                  style={{ background: colors[i % colors.length] }}
                />
                {name} · {formatMoney(amountCents)}
              </span>
            ))}
          </div>
        </>
      ) : (
        <p className="empty-state">
          Your spending story starts with your first expense.
        </p>
      )}
      <h3 className="text-xs muted mt-8 mb-5">
        INCOME & EXPENSES · LAST SIX MONTHS
      </h3>
      <div className="h-52">
        <Bar
          aria-label="Monthly income and expenses"
          role="img"
          data={{
            labels: trend.map((m) => formatMonth(m.month, "short")),
            datasets: [
              {
                label: "Income",
                data: trend.map((m) => m.incomeCents / 100),
                backgroundColor: "#7769ec",
                borderRadius: 4,
              },
              {
                label: "Expenses",
                data: trend.map((m) => m.expenseCents / 100),
                backgroundColor: "#b9cf8b",
                borderRadius: 4,
              },
            ],
          }}
          options={{
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: "bottom",
                labels: { usePointStyle: true, boxWidth: 8, color: "#92909c" },
              },
            },
            scales: {
              x: { grid: { display: false }, ticks: { color: "#92909c" } },
              y: {
                beginAtZero: true,
                grid: { color: "#88997d15" },
                ticks: {
                  color: "#92909c",
                  callback: (value) =>
                    `$${Number(value).toLocaleString("en-US")}`,
                },
              },
            },
          }}
        />
      </div>
      <table className="sr-only">
        <caption>Income and expenses, last six months</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Income</th>
            <th scope="col">Expenses</th>
          </tr>
        </thead>
        <tbody>
          {trend.map((m) => (
            <tr key={m.month}>
              <th scope="row">{formatMonth(m.month)}</th>
              <td>{formatMoney(m.incomeCents)}</td>
              <td>{formatMoney(m.expenseCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

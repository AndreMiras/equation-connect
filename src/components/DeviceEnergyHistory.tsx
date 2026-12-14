import type { Client, MonthlyEnergyHistoryType } from "equation-connect";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

interface DeviceEnergyHistoryProps {
  client: Client;
  deviceId: string;
}

interface MonthlyEnergyProps extends DeviceEnergyHistoryProps {
  selectedMonth: Date;
}

const monthFormat = new Intl.DateTimeFormat(undefined, {
  calendar: "gregory",
  month: "long",
  year: "numeric",
});
const energyFormat = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: 6,
});

const monthButtonClass =
  "flex h-9 w-9 items-center justify-center rounded-lg border border-edge text-fg-muted hover:border-edge-strong hover:text-fg disabled:cursor-not-allowed disabled:text-fg-disabled";

const MonthlyEnergy = ({
  client,
  deviceId,
  selectedMonth,
}: MonthlyEnergyProps) => {
  const year = selectedMonth.getFullYear();
  const month = selectedMonth.getMonth() + 1;
  const [history, setHistory] = useState<
    MonthlyEnergyHistoryType | null | "error"
  >();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    client.getDeviceMonthlyEnergy(deviceId, year, month).then(
      (data) => {
        if (active) setHistory(data);
      },
      () => {
        if (active) setHistory("error");
      },
    );
    return () => {
      active = false;
    };
  }, [client, deviceId, year, month, attempt]);

  if (history === undefined) {
    return (
      <p className="text-sm text-fg-muted" role="status">
        Loading energy history…
      </p>
    );
  }
  if (history === "error") {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm text-fg-muted">
        <p role="alert">Could not load energy history.</p>
        <button
          type="button"
          className="rounded-lg border border-edge px-3 py-1.5 hover:border-edge-strong hover:text-fg"
          onClick={() => {
            setHistory(undefined);
            setAttempt(attempt + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  const lastDay = new Date(selectedMonth);
  lastDay.setMonth(month, 0);
  const days = Array.from({ length: lastDay.getDate() }, (_, index) => {
    const day = index + 1;
    const kwh = history?.[String(day).padStart(2, "0")]?.kw_h;
    return {
      day,
      kwh:
        typeof kwh === "number" && Number.isFinite(kwh) && kwh >= 0
          ? kwh
          : null,
    };
  });
  if (days.every(({ kwh }) => kwh === null)) {
    return (
      <p className="text-sm text-fg-muted">
        No daily energy readings for this month.
      </p>
    );
  }

  const chartMax = Math.max(...days.map(({ kwh }) => kwh ?? 0)) || 1;

  return (
    <>
      <figure aria-hidden="true">
        <figcaption className="mb-2 text-sm text-fg-muted">
          Daily energy (kWh)
        </figcaption>
        <div className="flex gap-2">
          <div className="flex h-32 flex-col justify-between text-right text-xs tabular-nums text-fg-muted">
            <span>{energyFormat.format(chartMax)}</span>
            <span>0</span>
          </div>
          <div className="relative flex min-w-0 flex-1 gap-px sm:gap-1">
            <div className="absolute inset-x-0 top-32 border-t border-edge-strong" />
            {days.map(({ day, kwh }) => (
              <div key={day} className="relative min-w-0 flex-1">
                <div className="flex h-32 items-end">
                  {kwh !== null && (
                    <div
                      className="w-full min-h-px rounded-t-sm bg-sky-600 dark:bg-sky-400"
                      style={{ height: `${(kwh / chartMax) * 100}%` }}
                      title={`Day ${day}: ${energyFormat.format(kwh)} kWh`}
                    />
                  )}
                </div>
                {(day === 1 ||
                  day === days.length ||
                  (day % 5 === 0 && day <= days.length - 3)) && (
                  <span className="absolute left-1/2 mt-1 -translate-x-1/2 text-xs tabular-nums text-fg-muted">
                    {day}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-6 text-xs text-fg-muted">
          Blank days have no energy reading.
        </p>
      </figure>
      <details className="mt-3 border-t border-edge pt-3">
        <summary className="cursor-pointer text-sm font-medium text-fg-muted hover:text-fg">
          Daily readings
        </summary>
        <table className="mt-2 w-full text-sm tabular-nums">
          <caption className="sr-only">
            Daily energy for {monthFormat.format(selectedMonth)}
          </caption>
          <thead>
            <tr className="border-b border-edge text-fg-muted">
              <th className="py-1 text-left" scope="col">
                Day
              </th>
              <th className="py-1 text-right" scope="col">
                Energy (kWh)
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map(({ day, kwh }) => (
              <tr key={day} className="border-b border-edge-subtle">
                <th className="py-1 text-left font-normal" scope="row">
                  {day}
                </th>
                <td className="py-1 text-right">
                  {kwh === null ? "No data" : energyFormat.format(kwh)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
};

const DeviceEnergyHistory = ({
  client,
  deviceId,
}: DeviceEnergyHistoryProps) => {
  const [selectedMonth, setSelectedMonth] = useState(() => new Date());
  const year = selectedMonth.getFullYear();
  const month = selectedMonth.getMonth();
  const now = new Date();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

  const changeMonth = (offset: number) => {
    const date = new Date(selectedMonth);
    date.setMonth(month + offset, 1);
    setSelectedMonth(date);
  };

  return (
    <section
      aria-labelledby="energy-history-heading"
      className="mb-6 rounded-2xl border border-edge bg-card p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2
          id="energy-history-heading"
          className="text-sm font-medium text-fg-muted"
        >
          Energy history
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={monthButtonClass}
            aria-label="Previous month"
            disabled={year === 1 && month === 0}
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span
            className="min-w-28 text-center text-sm font-medium text-fg-secondary"
            aria-live="polite"
          >
            {monthFormat.format(selectedMonth)}
          </span>
          <button
            type="button"
            className={monthButtonClass}
            aria-label="Next month"
            disabled={isCurrentMonth}
            onClick={() => changeMonth(1)}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <MonthlyEnergy
        key={`${deviceId}/${year}/${month}`}
        client={client}
        deviceId={deviceId}
        selectedMonth={selectedMonth}
      />
    </section>
  );
};

export default DeviceEnergyHistory;

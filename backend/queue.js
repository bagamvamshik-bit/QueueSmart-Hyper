function nonNegative(value, fallback = 0) {
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function estimate(ahead, active, minutes=5, counters=2) {
  const safeAhead = nonNegative(ahead);
  const safeActive = nonNegative(active);
  const safeMinutes = nonNegative(minutes, 5);
  const safeCounters = Math.max(
    1,
    nonNegative(counters, 1)
  );

  return Math.floor(
    (safeAhead + safeActive) / safeCounters
  ) * safeMinutes;
}

function averageCompletionMinutes(records, fallback = 5) {
  const durations = records
    .map(record => {
      if (!record.startedAt || !record.endedAt) {
        return null;
      }

      const started = new Date(record.startedAt).getTime();
      const ended = new Date(record.endedAt).getTime();

      if (
        !Number.isFinite(started) ||
        !Number.isFinite(ended) ||
        ended < started
      ) {
        return null;
      }

      return (ended - started) / 60000;
    })
    .filter(duration => duration !== null);

  if (!durations.length) {
    return fallback;
  }

  return Math.max(
    1,
    Math.round(
      durations.reduce((sum, duration) => sum + duration, 0)
        / durations.length
    )
  );
}

function fifoWaitingTickets(tickets) {
  return tickets
    .filter(ticket => ticket.status === 'waiting')
    .slice()
    .sort((a, b) =>
      (Number(a.number) || 0) - (Number(b.number) || 0)
    );
}

module.exports = {
  estimate,
  averageCompletionMinutes,
  fifoWaitingTickets
};

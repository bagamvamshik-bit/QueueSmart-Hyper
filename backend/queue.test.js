const test = require('node:test');
const assert = require('node:assert/strict');
const {
  estimate,
  averageCompletionMinutes,
  fifoWaitingTickets
} = require('./queue');

test('available counter', () =>
  assert.equal(estimate(0, 1), 0));

test('two busy counters', () =>
  assert.equal(estimate(0, 2), 5));

test('four ahead', () =>
  assert.equal(estimate(4, 2), 15));

test('three counters', () =>
  assert.equal(estimate(3, 3, 4, 3), 8));

test('negative queue inputs are clamped', () => {
  assert.equal(estimate(-3, -2), 0);
});

test('zero counters use one counter safely', () => {
  assert.equal(estimate(2, 1, 5, 0), 15);
});

test('non-numeric ETA inputs do not produce NaN', () => {
  assert.equal(estimate('ahead', 'active', 'minutes', 'counter'), 0);
});

test('average completion time uses valid timestamps', () => {
  const records = [
    {
      startedAt: new Date('2027-01-01T10:00:00Z'),
      endedAt: new Date('2027-01-01T10:04:00Z')
    },
    {
      startedAt: new Date('2027-01-01T11:00:00Z'),
      endedAt: new Date('2027-01-01T11:06:00Z')
    }
  ];

  assert.equal(averageCompletionMinutes(records), 5);
});

test('average completion time ignores missing and reversed timestamps', () => {
  const records = [
    {
      startedAt: null,
      endedAt: new Date('2027-01-01T10:04:00Z')
    },
    {
      startedAt: new Date('2027-01-01T11:06:00Z'),
      endedAt: new Date('2027-01-01T11:00:00Z')
    }
  ];

  assert.equal(averageCompletionMinutes(records), 5);
});

test('zero valid completion duration has a minimum of one minute', () => {
  const records = [
    {
      startedAt: new Date('2027-01-01T10:00:00Z'),
      endedAt: new Date('2027-01-01T10:00:00Z')
    }
  ];

  assert.equal(averageCompletionMinutes(records), 1);
});

test('FIFO helper orders waiting tickets without mutating input', () => {
  const tickets = [
    { number: 12, status: 'waiting' },
    { number: 8, status: 'serving' },
    { number: 10, status: 'waiting' },
    { number: 9, status: 'waiting' }
  ];

  const ordered = fifoWaitingTickets(tickets);

  assert.deepEqual(
    ordered.map(ticket => ticket.number),
    [9, 10, 12]
  );
  assert.deepEqual(
    tickets.map(ticket => ticket.number),
    [12, 8, 10, 9]
  );
});

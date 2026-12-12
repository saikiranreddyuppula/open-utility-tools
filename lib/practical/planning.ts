import {
  area,
  check,
  clock,
  count,
  day,
  define,
  fmt,
  line,
  minutes,
  money,
  num,
  pad,
  pairs,
  quantity,
  rows,
  sum,
  time,
  unique,
} from './model';
const dateText = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const msDay = 86400000;
function interval(x: string) {
  const m = /^((?:[01]\d|2[0-3]):[0-5]\d)\s*-\s*((?:[01]\d|2[0-3]):[0-5]\d)$/.exec(x);
  check(
    m && minutes(m[1]!) < minutes(m[2]!),
    'Use HH:MM-HH:MM within one day, with end after start.',
  );
  return { start: minutes(m[1]!), end: minutes(m[2]!) };
}
function cents(n: number) {
  check(
    Math.abs(n * 100 - Math.round(n * 100)) < 0.0001,
    'Use amounts with at most two decimal places.',
  );
  return Math.round(n * 100);
}
function allocate(total: number, weights: number[]) {
  const all = sum(weights);
  check(all > 0, 'Provide at least one positive weight.');
  const exact = weights.map((w) => (w / all) * total),
    shares = exact.map(Math.floor);
  const order = exact.map((v, i) => ({ i, r: v - shares[i]! })).sort((a, b) => b.r - a.r);
  for (const { i } of order.slice(0, total - sum(shares))) shares[i]!++;
  return shares;
}
export const planning = [
  define(
    'math',
    'trip-settlement',
    'Group Expense Settlement',
    'travel friends balances reimburse',
    'Settle equal shares across people who paid different amounts.',
    'Use one name, total paid per person, including zeros. Use one currency. Ties for leftover cents follow entry order.',
    {
      list: area('Payments', 'Sam, 120\nLee, 25\nKim, 0\nJo, 15'),
    },
    ({ list }) => {
      const paid = pairs(list, true);
      unique(paid.map(([name]) => name));
      check(paid.length >= 2, 'Include at least two people.');
      const values = paid.map(([, v]) => cents(v)),
        total = sum(values);
      const shares = allocate(
        total,
        values.map(() => 1),
      );
      const balances = paid.map(([name], i) => ({ name, b: values[i]! - shares[i]! }));
      const owed = balances.filter((x) => x.b > 0),
        log: string[] = [];
      let i = 0;
      for (const p of balances)
        while (p.b < 0) {
          const recipient = owed[i]!,
            amount = Math.min(-p.b, recipient.b);
          p.b += amount;
          recipient.b -= amount;
          if (!recipient.b) i++;
          log.push(p.name + ' pays ' + recipient.name + '   ' + money(amount / 100));
        }
      return 'Total   ' + money(total / 100) + '\n' + (log.join('\n') || 'Already settled');
    },
  ),
  define(
    'math',
    'roommate-rent',
    'Rent by Room Size',
    'housing roommates apartment shared',
    'Split rent by private room size and equal access to common space.',
    'Use one name, bedroom area per line. Measure shared space and rooms in the same unit. Common area is shared equally.',
    {
      rent: num('Monthly rent', 2100, 0.01),
      shared: num('Shared area', 400),
      list: area('Private areas', 'Ari, 160\nNoa, 140'),
    },
    ({ rent, shared, list }) => {
      const rooms = pairs(list);
      unique(rooms.map(([name]) => name));
      const allocation = allocate(
        cents(+rent),
        rooms.map(([, n]) => n + +shared / rooms.length),
      );
      return rooms.map(([name], i) => name + '   ' + money(allocation[i]! / 100)).join('\n');
    },
  ),
  define(
    'math',
    'subscription-calendar',
    'Subscription Renewal Calendar',
    'budget recurring bills subscriptions',
    'See upcoming charges and total spending for the next twelve months.',
    'Start on the first of a month. Use name, amount, next charge date, interval in months. Dates beyond month end move to its last day.',
    {
      from: day('First day of month', '2026-01-01'),
      list: area('Renewals', 'Music, 9.99, 2026-01-31, 1\nHosting, 60, 2026-03-10, 12'),
    },
    ({ from, list }) => {
      check(from.endsWith('-01'), 'Choose the first of a month.');
      const until = new Date(from);
      until.setUTCFullYear(until.getUTCFullYear() + 1);
      let total = 0;
      const log: string[] = [];
      for (const row of rows(list, 200)) {
        const [name, price, next, every] = row.split(',').map((x) => x.trim());
        check(
          name &&
            price &&
            next &&
            every &&
            row.split(',').length === 4 &&
            /^\d{4}-\d\d-\d\d$/.test(next) &&
            Number.isFinite(Date.parse(next)) &&
            dateText(Date.parse(next)) === next &&
            next >= from &&
            Number.isInteger(+every) &&
            +every >= 1 &&
            +every <= 120,
          'Check each renewal date and interval (1 to 120 months).',
        );
        const d = new Date(next),
          v = cents(quantity(price));
        for (let i = 0; i < 12; i += +every) {
          const y = d.getUTCFullYear(),
            m = d.getUTCMonth() + i;
          const t = Date.UTC(
            y,
            m,
            Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()),
          );
          if (t >= +until) break;
          log.push(dateText(t) + '   ' + name + '   ' + money(v / 100));
          total += v;
        }
      }
      return '12-month total   ' + money(total / 100) + '\n' + log.sort().join('\n');
    },
  ),
  define(
    'math',
    'road-trip-cost',
    'Road Trip Cost',
    'fuel tolls travel carpool',
    'Estimate fuel stops, tolls and shared travel cost for a route.',
    'Use total distance including the return leg. Start with a full tank. Stops assume each refill restores the entire usable capacity.',
    {
      km: num('Distance (km)', 900, 1),
      fuel: num('Litres per 100 km', 7, 0.1),
      price: num('Price per litre', 1.6),
      tank: num('Usable tank (L)', 45, 1),
      fees: num('Tolls and parking', 20),
      people: count('Travellers', 3),
    },
    ({ km, fuel, price, tank, fees, people }) => {
      const l = (+km * +fuel) / 100,
        c = l * +price + +fees;
      return (
        'Trip   ' +
        money(c) +
        '\nAverage per person   ' +
        money(c / +people) +
        '\nFuel   ' +
        fmt(l) +
        ' L\nMinimum refill stops   ' +
        (Math.ceil(l / +tank) - 1)
      );
    },
  ),
  define(
    'time',
    'event-run-sheet',
    'Event Run Sheet',
    'agenda wedding conference timing',
    'Build a timed running order with gaps between activities.',
    'Enter activity, whole minutes per line. Day offsets are relative to the start. Gaps follow every activity except the last.',
    {
      start: clock('17:30'),
      gap: count('Gap (minutes)', 5, 1440, 0),
      list: area('Activities', 'Welcome, 15\nDinner, 60\nMusic, 90'),
    },
    ({ start, gap, list }) => {
      let cursor = minutes(start);
      return pairs(list)
        .map(([name, n]) => {
          check(Number.isInteger(n) && n <= 1440, 'Use whole minutes up to 1,440 per activity.');
          const slot = time(cursor) + ' - ' + time(cursor + n) + '   ' + name;
          cursor += n + +gap;
          return slot;
        })
        .join('\n');
    },
  ),
  define(
    'time',
    'calendar-free-slots',
    'Free Time Finder',
    'availability meetings calendar gaps',
    'Find uninterrupted time between appointments in a daily window.',
    'Use 24-hour ranges, one per line, in one time zone. Overlapping busy blocks are combined.',
    {
      window: line('Day window', '09:00-17:00'),
      minimum: count('Minimum minutes', 30, 1440),
      busy: area('Busy times', '09:30-10:00\n09:45-11:30\n13:00-15:00'),
    },
    ({ window, minimum, busy }) => {
      const { start, end } = interval(window);
      let cursor = start;
      const log: string[] = [];
      for (const slot of [
        ...rows(busy)
          .map(interval)
          .sort((a, b) => a.start - b.start),
        { start: end, end },
      ]) {
        const stop = Math.min(end, slot.start);
        if (stop - cursor >= +minimum)
          log.push(time(cursor) + ' - ' + time(stop) + '   ' + (stop - cursor) + ' min');
        cursor = Math.max(cursor, slot.end);
        if (cursor >= end) break;
      }
      return log.join('\n') || 'No matching gaps';
    },
  ),
  define(
    'time',
    'deadline-backplanner',
    'Deadline Backplanner',
    'project milestones dates countdown',
    'Schedule consecutive tasks backwards from a fixed deadline.',
    'Use task, whole calendar days in working order. Finish dates are inclusive. Weekends count.',
    {
      due: day('Last day', '2026-12-20'),
      tasks: area('Project stages', 'Draft, 5\nReview, 2\nPrint, 1'),
    },
    ({ due, tasks }) => {
      let cursor = Date.parse(due);
      return pairs(tasks)
        .reverse()
        .map(([name, d]) => {
          check(
            Number.isInteger(d) && cursor - d * msDay >= Date.parse('0001-01-01'),
            'Use whole days within the calendar range.',
          );
          const end = dateText(cursor);
          cursor -= d * msDay;
          return dateText(cursor + msDay) + ' to ' + end + '   ' + name;
        })
        .reverse()
        .join('\n');
    },
  ),
  define(
    'generators',
    'calendar-invite',
    'Calendar Event File',
    'ics icalendar invite appointment',
    'Create a downloadable calendar event with a location and duration.',
    'Start time follows the importing calendar’s local time zone (floating time). No invitations are sent.',
    {
      name: line('Event', 'Community lunch'),
      place: line('Location', 'Town hall, Room 3'),
      date: day('Date', '2026-12-18'),
      start: clock('12:30'),
      duration: count('Minutes', 60, 10080),
    },
    ({ name, place, date, start, duration }) => {
      const escape = (s: string) => s.replace(/([\\;,])/g, '\\$1').replace(/\r\n?|\n/g, '\\n');
      const fold = (s: string) => {
        let size = 0,
          out = '';
        for (const c of s) {
          const bytes = new TextEncoder().encode(c).length;
          if (size + bytes > 75) {
            out += '\r\n ';
            size = 1;
          }
          out += c;
          size += bytes;
        }
        return out;
      };
      return [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Open Utility Tools//Calendar//EN',
        'BEGIN:VEVENT',
        'UID:' + crypto.randomUUID() + '@openutilitytools.com',
        'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ''),
        'DTSTART:' + date.replaceAll('-', '') + 'T' + start.replace(':', '') + '00',
        'DURATION:PT' + duration + 'M',
        'SUMMARY:' + escape(name),
        'LOCATION:' + escape(place),
        'END:VEVENT',
        'END:VCALENDAR',
        '',
      ]
        .map(fold)
        .join('\r\n');
    },
    'ics',
  ),
  define(
    'generators',
    'round-robin-fixtures',
    'Round Robin Fixtures',
    'sports teams tournament schedule',
    'Pair every team once and rotate rest rounds for odd groups.',
    'Enter two to 64 unique team names, one per line. Each team plays at most once per round.',
    {
      list: area('Teams', 'North\nSouth\nEast\nWest\nCentral'),
    },
    ({ list }) => {
      const teams = unique(rows(list, 64));
      check(teams.length > 1, 'Add another team.');
      if (teams.length % 2) teams.push('');
      return Array.from({ length: teams.length - 1 }, (_, i) => {
        const games = teams.slice(0, teams.length / 2).map((a, j) => {
          const b = teams[teams.length - 1 - j]!;
          return a && b ? a + ' vs ' + b : (a || b) + ' rests';
        });
        teams.splice(1, 0, teams.pop()!);
        return 'Round ' + (i + 1) + '\n' + games.join('\n');
      }).join('\n\n');
    },
  ),
  define(
    'generators',
    'seating-groups',
    'Table Seating Planner',
    'party groups guests seating',
    'Seat groups together while balancing occupied tables.',
    'Enter group, people per line. Largest groups go first with a best-fit heuristic. No group is split. Table count may exceed the optimum.',
    {
      cap: count('Seats per table', 8, 500),
      list: area('Guest groups', 'Lee, 4\nJo, 3\nPat, 4\nAri, 2'),
    },
    ({ cap, list }) => {
      const tables: { seats: number; names: string[] }[] = [];
      for (const [name, n] of pairs(list).sort((a, b) => b[1] - a[1])) {
        check(
          Number.isInteger(n) && n <= +cap,
          'Each group must fit one table and use whole seats.',
        );
        const table = tables.find((t) => t.seats + n <= +cap);
        if (!table) tables.push({ seats: n, names: [name] });
        else {
          table.seats += n;
          table.names.push(name);
        }
        tables.sort((a, b) => b.seats - a.seats);
      }
      return tables
        .map(
          (t, i) => 'Table ' + (i + 1) + ' (' + t.seats + '/' + cap + ')   ' + t.names.join(', '),
        )
        .join('\n');
    },
  ),
  define(
    'text',
    'ranked-choice-count',
    'Ranked Choice Tally',
    'vote runoff poll election',
    'Count informal ranked ballots with round-by-round eliminations.',
    'List choices in preference order, comma separated, one ballot per line. Exhausted ballots leave the majority count. Elimination ties stop the tally.',
    {
      list: area('Ballots', 'Park, Museum\nMuseum, Park\nBeach, Park\nPark\nMuseum, Beach'),
    },
    ({ list }) => {
      const ballots = rows(list).map((s) => unique(s.split(',').map((x) => x.trim())));
      const active = new Set(ballots.flat());
      check(!active.has('') && active.size <= 50, 'Include 1 to 50 non-empty choices.');
      const log: string[] = [];
      while (active.size) {
        const counts = new Map([...active].map((x) => [x, 0]));
        let n = 0;
        for (const ballot of ballots) {
          const choice = ballot.find((x) => active.has(x));
          if (choice) {
            counts.set(choice, counts.get(choice)! + 1);
            n++;
          }
        }
        const ranked = [...counts].sort((a, b) => a[1] - b[1]);
        log.push(
          'Round ' +
            (log.length + 1) +
            '   ' +
            ranked.map(([k, v]) => k + ' ' + v).join(' / ') +
            '   Exhausted ' +
            (ballots.length - n),
        );
        const [winner, votes] = ranked.at(-1)!;
        if (votes > n / 2) {
          log.push('Winner   ' + winner);
          break;
        }
        if (!n || ranked[0]![1] === ranked[1]?.[1]) {
          log.push('Tie for elimination');
          break;
        }
        active.delete(ranked[0]![0]);
      }
      return log.join('\n');
    },
  ),
  define(
    'math',
    'final-exam-target',
    'Final Exam Target',
    'school grade test score',
    'Find the exam score needed to reach a course grade.',
    'Current grade excludes the exam. Assumes a single weighted exam with no curve or bonus points.',
    {
      grade: num('Current (%)', 86, 0, 100),
      weight: num('Exam weight (%)', 30, 0.01, 100),
      target: num('Goal (%)', 90, 0, 100),
    },
    ({ grade, weight, target }) => {
      const base = (+grade * (100 - +weight)) / 100;
      const need = ((+target - base) * 100) / +weight;
      return (
        (need <= 0
          ? 'Goal already secured'
          : need > 100
            ? 'Goal exceeds available points'
            : 'Required exam score   ' + fmt(Math.ceil(need * 100 - 1e-9) / 100) + '%') +
        '\nPossible final grade   ' +
        fmt(base) +
        '% to ' +
        fmt(base + +weight) +
        '%'
      );
    },
  ),
  define(
    'time',
    'subtitle-sync',
    'Subtitle Timing Repair',
    'srt captions offset drift',
    'Correct a fixed subtitle delay or gradual drift in an SRT file.',
    'Stretch timestamps first, then apply the offset. A positive offset delays captions. Times before zero are rejected.',
    {
      shift: num('Offset (ms)', 500, -86400000, 86400000, true),
      scale: num('Time scale (%)', 100, 1, 1000),
      srt: area(
        'SRT subtitles',
        '1\n00:00:01,000 --> 00:00:03,500\nWelcome!\n\n2\n00:00:04,000 --> 00:00:06,000\nTake a seat.',
      ),
    },
    ({ shift, scale, srt }) => {
      const format = (n: number) =>
        pad(Math.floor(n / 3600000)) +
        ':' +
        pad(Math.floor(n / 60000) % 60) +
        ':' +
        pad(Math.floor(n / 1000) % 60) +
        ',' +
        String(n % 1000).padStart(3, '0');
      return (
        srt
          .trim()
          .split(/\r?\n\r?\n/)
          .map((block, i) => {
            const [id, timing, ...body] = block.split(/\r?\n/);
            const stamps = timing?.split(/\s+-->\s+/).map((s) => {
              check(
                /^\d\d:[0-5]\d:[0-5]\d,\d{3}$/.test(s),
                'Invalid timestamp in block ' + (i + 1),
              );
              return (
                Math.round(
                  ((minutes(s) * 60000 + Number(s.slice(6, 8)) * 1000 + Number(s.slice(9))) *
                    +scale) /
                    100,
                ) + +shift
              );
            });
            check(
              id &&
                /^\d+$/.test(id) &&
                body.length &&
                stamps?.length === 2 &&
                stamps[0]! >= 0 &&
                stamps[0]! < stamps[1]! &&
                stamps[1]! < 360000000,
              'Check block ' + (i + 1) + ' and the adjusted time range.',
            );
            return [id, stamps.map(format).join(' --> '), ...body].join('\n');
          })
          .join('\n\n') + '\n'
      );
    },
    'srt',
  ),
];

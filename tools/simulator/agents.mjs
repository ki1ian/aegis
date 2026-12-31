import { createRandom } from './random.mjs'

/**
 * How often things go a certain way. A crash is silent: the agent just stops sending.
 */
const NORMAL = {
  toolError: 0.05,
  question: 0.1,
  fail: 0.05,
  interrupt: 0.05,
  crash: 0,
}
/** For visitors who only stay a moment: a bit of everything, and most agents busy. */
const DEMO = {
  toolError: 0.08,
  question: 0.05,
  fail: 0.1,
  interrupt: 0.05,
  crash: 0.05,
}
const TROUBLED = {
  toolError: 0.3,
  question: 0.25,
  fail: 0.35,
  interrupt: 0.1,
  crash: 0.25,
}

export const FLEETS = {
  small: { agents: 8, habits: NORMAL },
  large: { agents: 1000, habits: NORMAL },
  trouble: { agents: 12, habits: TROUBLED },
  demo: { agents: 24, habits: DEMO },
}

const PROJECTS = [
  'web-shop',
  'mobile-app',
  'billing',
  'search',
  'docs-site',
  'data-import',
]
const SUB_AGENT_ROLES = ['reviewer', 'tester', 'researcher']
const TOOLS = ['Read', 'Edit', 'Bash', 'Grep', 'WebFetch']

/**
 * The members of a fleet. They work in groups of four: three sessions of their own, and one
 * sub-agent that belongs to the first of them. A squad has two groups.
 */
export function createFleet(count) {
  return Array.from({ length: count }, (_, i) => {
    const squadNumber = Math.floor(i / 8)
    const project = PROJECTS[squadNumber % PROJECTS.length]
    const round = Math.floor(squadNumber / PROJECTS.length)
    const agent = {
      // The same keys on every run, so that old runs do not fill up the board.
      key: `simulator:${i + 1}`,
      squad: round === 0 ? project : `${project}-${round + 1}`,
    }
    if (i % 4 === 3) {
      agent.role = SUB_AGENT_ROLES[Math.floor(i / 4) % SUB_AGENT_ROLES.length]
      agent.parent_key = `simulator:${i - 2}`
    }
    return agent
  })
}

/**
 * The endless story of one agent, as steps of "wait this many seconds, then report this".
 * It knows nothing about clocks or networks, so tests can run through hours of it at once.
 */
export function* live(seed, habits) {
  const random = createRandom(seed)
  const wait = (low, high) => random.between(low, high)

  let pause = wait(0, 15)
  while (true) {
    yield { after: pause, type: 'agent.started' }

    const tasks = Math.ceil(wait(1, 6))
    let crashed = false
    for (let i = 0; i < tasks && !crashed; i++) {
      yield { after: wait(2, 30), type: 'task.started' }
      crashed = yield* work(random, habits)
    }

    if (crashed) {
      // Silent for long enough to be noticed with the normal limits, which are 5 and 15 minutes.
      pause = wait(1200, 1800)
    } else {
      yield {
        after: wait(5, 60),
        type: 'agent.stopped',
        payload: { reason: 'exit' },
      }
      pause = wait(30, 120)
    }
  }
}

/** One task. Returns true if the agent crashed in the middle of it. */
function* work(random, habits) {
  const steps = Math.ceil(random.between(2, 10))
  for (let i = 0; i < steps; i++) {
    const tool = random.pick(TOOLS)

    if (random.chance(habits.question)) {
      yield {
        after: random.between(1, 5),
        type: 'input.required',
        payload: { kind: 'approval', tool },
      }
      yield { after: random.between(10, 90), type: 'input.resolved' }
    }

    yield {
      after: random.between(1, 8),
      type: 'tool.started',
      payload: { tool },
    }
    if (random.chance(habits.crash / steps)) {
      return true
    }
    const seconds = random.between(0.2, tool === 'Bash' ? 40 : 4)
    yield {
      after: seconds,
      type: 'tool.finished',
      payload: {
        tool,
        outcome: random.chance(habits.toolError) ? 'error' : 'ok',
        duration_ms: Math.round(seconds * 1000),
      },
    }
  }

  if (random.chance(habits.fail)) {
    yield { after: 1, type: 'task.failed', payload: { reason: 'rate_limit' } }
  } else if (random.chance(habits.interrupt)) {
    yield { after: 1, type: 'task.interrupted', payload: { reason: 'user' } }
  } else {
    yield { after: 1, type: 'task.completed' }
  }
  return false
}

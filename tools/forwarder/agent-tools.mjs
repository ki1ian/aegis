import * as claudeCode from './claude-code.mjs'
import * as codex from './codex.mjs'

/** The agent tools that Aegis can be connected to, by the name used in commands. */
export const AGENT_TOOLS = { 'claude-code': claudeCode, codex }

# Connect an agent tool

Aegis shows an agent as soon as someone sends events about it. For [Claude Code](#claude-code) and
[Codex](#codex) there are ready-made connections. Any other tool can send events in the format of
[EVENTS.md](EVENTS.md).

## Claude Code

You need Aegis set up as described in the [README](../README.md), with its `.env` file, and Claude
Code on the same computer. The steps are the same on macOS, Windows and Linux.

1. In the folder of this repository, run:

   ```bash
   node tools/forwarder/setup.mjs
   ```

   It ends with `Aegis is running and accepts the key.` If not, it says what to do.

2. Start a **new** Claude Code session in any project. Sessions that are already open may not notice
   the change.

3. The session appears on the dashboard, in a squad named after the project's folder. Give it
   something to do, and watch its status follow.

To disconnect, run `node tools/forwarder/setup.mjs --remove`. Do this before you delete or move this
repository. After moving it, run the setup again.

### What it changes

The setup adds _hooks_ to Claude Code's own settings file, `.claude/settings.json` in your home
folder. A hook is a program that Claude Code starts when something happens. Everything else in the
file stays as it is, and a copy from before is kept beside it as `settings.json.before-aegis`.

The hook is the _forwarder_, `tools/forwarder/forward.mjs`. It takes what Claude Code reports, turns
it into an Aegis event and sends it to the server on your computer. The key comes from Aegis' own
`.env`, so it is not copied anywhere.

### What is sent

| When this happens in Claude Code             | Aegis gets                        | The agent is then |
| -------------------------------------------- | --------------------------------- | ----------------- |
| A session is opened or resumed               | `agent.started`                   | idle              |
| You send a prompt                            | `task.started`                    | active            |
| A tool starts                                | `tool.started`                    | active            |
| A tool ends, well or with an error           | `tool.finished`, how long it took | active            |
| It asks for permission, or asks you a choice | `input.required`                  | waiting           |
| It finishes its answer                       | `task.completed`                  | idle              |
| You interrupt it, or refuse a permission     | `task.interrupted`                | idle              |
| An error ends the answer, such as a limit    | `task.failed`                     | fault             |
| A sub-agent starts or ends                   | `agent.started`, `agent.stopped`  | idle, offline     |
| The session is closed                        | `agent.stopped`                   | offline           |

Beside that, an event holds the session's id, the name of the project's folder, the kind of
sub-agent, the name of the tool and a short code for the reason. Prompts, answers, commands, file
contents and paths stay behind in the forwarder. They are not even sent to the Aegis server.

### When Aegis is not running

Claude Code works as usual and shows no error. What happens in the meantime is not sent later.

Claude Code waits for the forwarder each time, about a tenth of a second on a Linux test machine and
at most half a second longer when the server does not answer.

### Known limits

- Claude Code does not say that you allowed something. The agent shows as waiting until the tool
  has finished.
- A sub-agent that is stopped by force does not say so. It shows as lost after a while.
- Claude Code sessions in the cloud cannot reach a server on your computer.
- Inside WSL, `127.0.0.1` can mean WSL instead of Windows. Run Claude Code and Aegis on the same
  side.

### Nothing arrives?

1. Run the setup again. It checks whether the server answers and accepts the key.
2. Start a new session, and type `/hooks` in it. The list should show the forwarder.
3. Check that `node --version` works in the terminal in which you start Claude Code.

Tested with Claude Code 2.1.358 on Linux, and with live sessions on Windows 10.

## Codex

You need the same as for Claude Code, with Codex instead. The steps are the same on macOS, Windows and
Linux.

1. In the folder of this repository, run:

   ```bash
   node tools/forwarder/setup.mjs codex
   ```

   It ends with `Aegis is running and accepts the key.` If not, it says what to do.

2. Start Codex in any project. It says **Hooks need review**, because it does not run new hooks before
   you have seen them. Look at them and choose to trust them. Each of the 11 hooks runs the same
   command, which ends with `forward.mjs -e 0 codex`.

3. Give it something to do. The session appears on the dashboard with your **first prompt**, in a squad
   named after the folder you started Codex in.

**With the editor extension:** it uses the same settings as Codex in the terminal, but it may skip new
hooks without telling you. So do step 2 once in a terminal, signed in with the same account, and then
restart the editor. `npx @openai/codex` starts Codex there without installing it. In PowerShell on
Windows, type `npx.cmd`. If the extension is set to run in WSL, everything has to be set up inside WSL.

To disconnect, run `node tools/forwarder/setup.mjs codex --remove`. Do this before you delete or move
this repository. After moving it, run the setup again and trust the hooks again.

### What it changes

The setup adds hooks to `.codex/hooks.json` in your home folder, or to the folder in `CODEX_HOME`. If
the file was there before, a copy is kept beside it as `hooks.json.before-aegis`. Codex remembers in
its own `config.toml` that you trust the hooks.

### What is sent

| When this happens in Codex                   | Aegis gets                       | The agent is then |
| -------------------------------------------- | -------------------------------- | ----------------- |
| You send the first prompt, or resume and ask | `agent.started`, `task.started`  | active            |
| You send another prompt                      | `task.started`                   | active            |
| A tool starts                                | `tool.started`                   | active            |
| A tool ends                                  | `tool.finished`, without a time  | active            |
| It asks for permission, or asks you a choice | `input.required`                 | waiting           |
| It finishes its answer                       | `task.completed`                 | idle              |
| You interrupt it, or refuse a permission     | `task.interrupted`               | idle              |
| The model answers with an error or a limit   | `task.failed`                    | fault             |
| A sub-agent starts or ends                   | `agent.started`, `agent.stopped` | idle, offline     |
| The session is closed                        | `agent.stopped`                  | offline           |

Beside that, an event holds the session's id, the name of the folder, the kind of sub-agent and the
name of the tool. Prompts, answers, commands, error texts, file contents and paths stay behind in the
forwarder.

### When Aegis is not running

Codex works as usual and shows no error. What happens in the meantime is not sent later. Codex waits
for the forwarder at most steps, about a tenth of a second on a Linux test machine and at most half a
second longer when the server does not answer. On Windows it takes longer, because Codex starts
PowerShell for every hook.

### Known limits

- Codex does not say whether a tool worked, so the dashboard counts no tool errors for it.
- Codex does not say how long a tool took either. Aegis measures it, which comes out slightly too long,
  because the forwarder runs in between. A tool has no time when it needed your permission, or when the
  same tool ran twice side by side.
- For a command that runs longer than about ten seconds, Codex does not report the end. It has no time.
- After you close Codex or type `/clear`, the old session shows as idle for about a minute. Codex keeps
  it in the background that long. Work that is still going on continues there, and stays visible.
- In the editor extension, going back from a chat does not end it, so its agent stays idle. It goes
  offline when you archive the chat, or after 30 quiet minutes.
- After a `/review`, the session shows as active until your next prompt.
- When the connection to the model drops, the agent shows a fault while Codex tries again.
- Codex in the cloud cannot reach a server on your computer.

### What has been tried

Every row of the table above was tested with the command line version of Codex 0.180.0 on Linux, with a
stand-in for the model. On Windows 10, Codex was used in the terminal and in the VS Code extension: the
status and permissions showed up, and Codex kept working with Aegis closed. The tool times were not
checked there. Not tried yet: macOS and the desktop app, which has a **Hooks** page of its own in its
settings, where you review them.

Codex can also use a model on your own computer, without an account, through
[Ollama](https://ollama.com) or LM Studio: `codex --oss`. The hooks are the same.

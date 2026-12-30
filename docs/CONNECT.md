# Connect an agent tool

Aegis shows an agent as soon as someone sends events about it. For Claude Code there is a ready-made
connection. Any other tool can send events in the format of [EVENTS.md](EVENTS.md).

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

Tested with Claude Code 2.1.358.

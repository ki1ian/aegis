-- Names people chose for agents. They are kept apart from the agents table because a rename is
-- not an event: rebuilding agents from the event log must not lose them, and a name sent by the
-- agent's tool must not overwrite them.
CREATE TABLE agent_names (
    agent_key text PRIMARY KEY,
    name      text NOT NULL
);

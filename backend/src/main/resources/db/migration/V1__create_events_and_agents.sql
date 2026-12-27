-- Every event ever received, in arrival order. Rows are added and never changed;
-- the agents table below can always be rebuilt from this one.
CREATE TABLE events (
    id             bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id       uuid        NOT NULL UNIQUE, -- chosen by the sender, so a retry is not stored twice
    schema_version smallint    NOT NULL,
    occurred_at    timestamptz NOT NULL,        -- the sender's clock, for display only
    received_at    timestamptz NOT NULL DEFAULT now(), -- the server's clock, for timers
    source         text        NOT NULL,
    agent_key      text        NOT NULL,
    agent_name     text,
    agent_role     text,
    squad          text,
    parent_key     text,
    type           text        NOT NULL,
    payload        jsonb       NOT NULL DEFAULT '{}',
    CONSTRAINT events_payload_is_object CHECK (jsonb_typeof(payload) = 'object')
);

-- One agent's history, newest first.
CREATE INDEX events_agent_key_id_idx ON events (agent_key, id DESC);

-- Finding old events to delete.
CREATE INDEX events_received_at_idx ON events (received_at);

-- The current state of each agent, worked out from its events.
CREATE TABLE agents (
    agent_key       text        PRIMARY KEY,
    source          text        NOT NULL,
    name            text        NOT NULL,
    role            text,
    squad           text,
    -- Not a foreign key: a sub-agent's first event may arrive before its parent's.
    parent_key      text,
    state           text        NOT NULL,
    state_since     timestamptz NOT NULL,
    first_seen_at   timestamptz NOT NULL,
    last_event_at   timestamptz NOT NULL,
    -- The quiet limit is longer while a tool is running, so the last type matters.
    last_event_type text        NOT NULL,
    CONSTRAINT agents_state_is_known
        CHECK (state IN ('active', 'idle', 'waiting', 'fault', 'lost_signal', 'offline'))
);

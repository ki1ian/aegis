-- The tool a waiting agent asked about. When a different tool finishes, the agent is still
-- waiting for its answer.
ALTER TABLE agents ADD COLUMN waiting_tool text;

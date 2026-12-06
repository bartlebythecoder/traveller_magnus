-- One row per (UTC day, event name), holding a running total. Nothing else is stored.
CREATE TABLE IF NOT EXISTS hits (
    day   TEXT    NOT NULL,
    event TEXT    NOT NULL,
    n     INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, event)
);

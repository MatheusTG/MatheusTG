create table settings (
    only_row boolean primary key default true check (only_row),
    visitors boolean not null default false,
    duration interval not null default '1 hour' check (duration > interval '0'),
    hourly_limit integer not null default 5 check (hourly_limit > 0),
    blocked_words text[] not null default '{}'
);

insert into settings default values;

create table items (
    name text primary key,
    value jsonb,  -- null until the owner sets it: an item can have permissions before a value
    access text not null default 'blocked' check (access in ('blocked', 'review', 'free'))
);

create table edits (
    id integer generated always as identity primary key,
    changes jsonb not null,
    author varchar(24) not null,
    show_author boolean not null,
    sender text,  -- code that stands for the visitor, erased within a day
    message varchar(500) not null,
    status text not null check (status in ('pending', 'live', 'removed')),
    sent_at timestamptz not null,
    live_at timestamptz,
    duration interval not null,
    check (status <> 'live' or live_at is not null)
);

-- the ranking of the game

create table players (
    account bigint primary key,  -- the number of the GitHub account, which never changes
    name varchar(40) not null,
    blocked boolean not null default false,
    sent_at timestamptz not null
);

create table scores (
    account bigint not null references players,
    week date not null,  -- its Monday
    score integer not null,
    seconds integer not null,
    level integer not null,
    cleaned integer not null,
    seed bigint not null unique,  -- two accounts can't send the same run
    sent_at timestamptz not null,
    primary key (account, week)
);

-- the challenge of the day, where everyone plays with the same seed
create table daily_scores (
    account bigint not null references players,
    day date not null,
    score integer not null,
    seconds integer not null,
    level integer not null,
    cleaned integer not null,
    sent_at timestamptz not null,
    primary key (account, day)
);

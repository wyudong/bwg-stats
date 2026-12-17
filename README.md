# bwg-stats

View BandwagonHost VPS traffic in your terminal. Run `bwg-stats` with no arguments to see the last 7 days.

## Setup

Use Node.js 24 or newer. The CLI and tests use only built-in Node.js modules. No package installation is needed.

From the project directory, create a local configuration file if you don't already have one.

```sh
cp -n .env.example .env
chmod 600 .env
```

Edit `.env` with your VPS ID and API key. Keep the file private. Git ignores it.

```dotenv
BWG_VEID=your_vps_id
BWG_API_KEY=your_api_key
```

The CLI checks each variable in the environment first, then in the current working directory's `.env`. If you run the installed command from another directory, export both variables or provide a local `.env` there.

## Usage

Run `./bwg-stats` from this directory, or use `bwg-stats` if it's on your PATH.

| Command | Short form | Chart |
| --- | --- | --- |
| `bwg-stats --week` | `-w` | Last 7 days, one bar per day (default) |
| `bwg-stats --day` | `-d` | Last 24 hours, one bar per hour |
| `bwg-stats --month` | `-m` | Last 30 days, one bar per day |
| `bwg-stats --help` | `-h` | Show usage without contacting the API |

Choose one time window per run. Each row shows the interval's local start time and the sum of incoming and outgoing traffic. The windows roll back from the time you run the command. For example, a weekly chart run at 18:00 uses 24-hour intervals starting at 18:00 in a fixed-offset time zone.

The CLI fetches fresh data on each chart request and saves no traffic history. It skips intervals with no samples. If the API returns partial history, the total covers only the samples received. Units are decimal (1 GB = 1,000,000,000 bytes).

## Run the tests

From the project directory, run

```sh
node --test test.cjs
```

The tests use synthetic traffic, a temporary configuration file, and mocked API responses. They run offline without VPS credentials. They cover time windows, traffic totals, credential lookup, flag selection, and error handling.

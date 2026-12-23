# WealthTracker

WealthTracker is a React personal finance tracker with Google sign-in and Firestore sync. The V2 rebuild is underway on `rebuild/wealthtracker-v2`. Follow [progress](docs/PROGRESS.md) for the current milestone and [the master plan](docs/MASTER_PLAN.md) for the complete scope.

| Section | What works today |
|---|---|
| Overview | Dashboard, holdings, cash flow and manual snapshots |
| Wealth | Asset forms, liabilities, net worth and historical charts |
| Money | Income, expenses, date filters and monthly insights |
| Plan | Goals with manual or linked progress and allocation estimates |
| Tools | HDFC statement and Angel One holdings import |

The default reporting currency is INR. Some records carry a currency field, but mixed-currency conversion remains unfinished. Loan estimates use a limited EMI calculation. Review imported entries for duplicate payees and dates before relying on totals. The allocation target editor does not persist changes yet. See the [audit](docs/AUDIT.md) for details.

## Run locally

Use a supported Node runtime and the root lockfile. The current verification used Node 24 and npm 11.

1. Run `npm ci`. Use a dedicated development Firebase project for authenticated work.
2. Enable Google sign-in, configure a Firestore database and restrict records by authenticated owner. Verify access rules with synthetic users before storing data.
3. Copy `.env.example` to `.env.local` and supply that project's six Firebase web settings. Keep privileged credentials out of client code.
4. Run `npm start` and open [localhost](http://localhost:3000). With missing configuration the login screen shows a setup message.

## Data and appearance

The current document is `wealthtrackerUsers/{uid}`. Sign-in loads the document online. When a read fails, retry or sign out. A failed save leaves changes in memory with a retry action. Resolve it before closing the page. Avoid editing the same collection from multiple devices at once. Review [storage and migration constraints](docs/architecture/0001-backend.md).

The palette button selects System, Light, Dark or AMOLED and a preset or custom color. Preferences stay on the device. The app uses Emotion, local Material Symbols Rounded SVGs, Recharts and GSAP. See [third-party notices](public/third-party/material-symbols.txt).

## Development and verification

- Run `npm run lint` and `npm test`. For the isolated Chrome fixture run `npm ci --prefix qa` and `npm --prefix qa run check`. It does not sign into Firebase.
- Set `BUILD_PATH` to an empty external folder before `npm run build` to keep historical tracked artifacts intact. See [verification and rollback](docs/VERIFICATION.md).
- Read [contributor guidance](AGENTS.md), the [Essentials design map](docs/ESSENTIALS.md) and the [workflow comparison](docs/WORKFLOWS.md). Future capabilities are listed separately from working screens.

## Firebase and deployment

This is an illustrative owner-only rule for the existing path. It does not cover membership, schema validation or future subcollections. The repository does not contain the currently deployed rules.

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /wealthtrackerUsers/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
}
}
```

The [Pages workflow](.github/workflows/deploy-pages.yml) builds the static frontend on main or manual dispatch. Configure these GitHub Actions settings for the intended project.

- `REACT_APP_FIREBASE_API_KEY`
- `REACT_APP_FIREBASE_AUTH_DOMAIN`
- `REACT_APP_FIREBASE_PROJECT_ID`
- `REACT_APP_FIREBASE_STORAGE_BUCKET`
- `REACT_APP_FIREBASE_MESSAGING_SENDER_ID`
- `REACT_APP_FIREBASE_APP_ID`

The workflow uses example fallbacks when settings are absent. Check the actual target before release. The configured site is [WealthTracker on GitHub Pages](https://katboykarthi.github.io/WealthTracker/). V2 has not been published there.

## License

Private Project - Karthick Wealth-tracker

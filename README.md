# Karthick Wealth-tracker - Security Enhanced

A privacy-first, secure wealth tracker application built with React.

## Material 3 Expressive interface

WealthTracker uses a centralized Material 3 Expressive token system in
`src/styles/index.js`. It replaces the previous liquid-glass presentation with
tonal surfaces, connected shapes, semantic colour roles, accessible focus
states, tabular financial figures and reduced-motion support.

- Use the palette button in the app bar to select System, Light, Dark or AMOLED
  mode. The setting is stored locally on the device.
- Sage, Lavender, Ocean and Peach palettes are supplied, along with a custom
  accent that derives matching tonal containers.
- Desktop uses an expandable navigation rail; small screens use a fixed
  Material bottom navigation dock with safe-area spacing.
- Shared page primitives, cards, dialogs, tables and form controls consume the
  same semantic tokens so the finance workflows retain their existing behavior.

## Google Login + Cloud Sync

The app now supports:
- Google sign-in (Gmail login) using Firebase Authentication
- User-scoped cloud data storage in Firestore (`wealthtrackerUsers/{uid}`)

### Firebase Setup
1. Create a Firebase project.
2. Enable **Authentication > Sign-in method > Google**.
3. Create a **Firestore Database**.
4. Copy `.env.example` to `.env.local` and fill in your Firebase keys.
5. Run the app with `npm start`.
6. Set Firestore rules so each signed-in user can access only their own document:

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

Without Firebase env values, the app will show a configuration message on the login screen.

### GitHub Pages Deployment Firebase Config

The deployed build at `https://katboykarthi.github.io/WealthTracker/` is created in GitHub Actions, so it does not use your local `.env.local`.

Set these repository secrets (Settings -> Secrets and variables -> Actions):
- `REACT_APP_FIREBASE_API_KEY`
- `REACT_APP_FIREBASE_AUTH_DOMAIN`
- `REACT_APP_FIREBASE_PROJECT_ID`
- `REACT_APP_FIREBASE_STORAGE_BUCKET`
- `REACT_APP_FIREBASE_MESSAGING_SENDER_ID`
- `REACT_APP_FIREBASE_APP_ID`

The deploy workflow now:
- Uses all six GitHub secrets when they are present.
- Falls back to `.env.example` if secrets are missing.
- Fails the build if any required Firebase variable is still empty.

## 🔒 Security Features

### Input Validation & Sanitization
- **XSS Prevention**: All user inputs are sanitized to remove HTML special characters and potential injection vectors
- **Numeric Validation**: Financial inputs are validated to ensure they are valid numbers within acceptable ranges
- **String Length Limits**: Text inputs are capped at 255 characters to prevent buffer overflow-like issues
- **Form Validation**: Required fields are validated before processing
- **Data Type Checking**: All data is validated for correct types before storage and processing

### Security Functions
Located in `utils/security.js`:
- `sanitizeInput()` - Removes potentially harmful characters from inputs
- `validateNumericInput()` - Validates financial amounts
- `validateFormFields()` - Checks required fields
- `validateDataIntegrity()` - Verifies data structure integrity

### Implementation Highlights
1. **Controlled Cloud Sync**: Data sync happens only with your configured Firebase project
2. **No Tracking**: Complete privacy - no analytics or third-party services
3. **Client-Side Only**: Entire application runs in the browser
4. **Validated Data**: Every financial entry is validated before storage

## 📁 Project Structure

```
WealthTracker/
├── public/                     # Static assets (index.html, manifest, etc.)
├── src/
│   ├── App.jsx                 # Root application component
│   ├── main.jsx                # React entry point
│   ├── routes.jsx              # Route configuration
│   ├── firebase.js             # Firebase initialization & config
│   ├── liquid-glass.css        # Global / special visual effect styles
│   ├── assets/                 # Images, icons and other static assets
│   ├── components/             # Reusable UI components
│   ├── constants/              # App-wide constants & configuration
│   ├── hooks/                  # Custom React hooks
│   ├── layouts/                # Layout components (shell, dashboards, etc.)
│   ├── pages/                  # Route-level pages/screens
│   ├── services/               # API/Firebase/data access services
│   ├── store/                  # State management (e.g. context/reducers)
│   └── utils/                  # Utilities (security, formatting, helpers)
├── build/                      # Production build output (generated)
├── node_modules/               # Installed dependencies (generated)
├── package.json                # Project metadata & scripts
├── package-lock.json           # Locked dependency versions
└── README.md                   # This file
```

## 🏗️ Architecture

### Constants (`constants/index.js`)
- Currency definitions
- Asset and liability types
- Navigation items
- Application configuration
- Security settings

### Utils

#### Security (`utils/security.js`)
- Input sanitization to prevent XSS attacks
- Numeric validation with bounds checking
- Form field validation
- Data integrity verification

#### Formatting (`utils/formatting.js`)
- Currency formatting with scaling (K, L, Cr)
- Date formatting to Indian locale
- Percentage formatting
- Safe number conversion

### Styles (`styles/index.js`)
- Centralized button styles
- Card and input styles
- Label styles
- Dark/Light mode color schemes
- Shared color palette

## 🚀 Features

### Wealth Tracking
- 📊 Dashboard with net worth overview
- 🏛️ Asset tracking (10+ asset types)
- 💳 Liability management
- 📈 Net worth trends over time
- 🎯 Financial goals with progress tracking

### Security Measures
- ✅ Input sanitization on all forms
- ✅ Numeric bounds validation
- ✅ Required field validation
- ✅ Data type verification
- ✅ No external dependencies for sensitive operations

### User Experience
- 🎨 Beautiful, intuitive interface
- 🌙 Dark mode support
- 📱 Responsive design
- 🌍 Multi-currency support
- ⚡ Fast local-only processing

## 🔐 Security Best Practices Implemented

1. **Input Validation**: All user inputs are validated before processing
2. **Output Encoding**: Special characters are removed to prevent injection
3. **Data Isolation**: All data stays on the user's device
4. **Type Safety**: Strict type checking for numeric inputs
5. **Error Handling**: Proper error messages without exposing sensitive info
6. **Account-Scoped Sync**: Data is stored and loaded only for the logged-in Google user

## 📦 Dependencies

- React 19+
- Firebase (Authentication + Firestore)
- Recharts (charts & visualizations)
- Emotion (styled components & theming)
- GSAP (animations)
- XLSX (Excel export/import utilities)

## 🎯 Future Security Enhancements

- [ ] Data encryption at rest (using Web Crypto API)
- [ ] Export/Import functionality with encryption
- [ ] Session timeout implementation
- [ ] Audit logging for data changes
- [ ] Backup & recovery mechanisms
- [ ] Two-factor authentication support

## 🧪 Local Development

Make sure you have Node.js installed, then:

```bash
npm install
npm start
```

This runs `react-scripts start` and serves the app at `http://localhost:3000`.

For a production build:

```bash
npm run build
```

To deploy to GitHub Pages (from the `main` branch, with Firebase env configured as described above):

```bash
npm run deploy
```

## 📝 App Usage

### Adding Assets
1. Click "Add Asset" in the dashboard
2. Select asset type
3. Enter asset details (name, value, currency)
4. All inputs are automatically validated and sanitized

### Managing Liabilities
1. Navigate to "Liabilities" section
2. Click "Add Liability"
3. Enter loan details
4. Data is validated before saving

### Tracking Progress
1. Use "Net Worth" section to take snapshots
2. View historical trends
3. Set financial goals and track progress

## 🛡️ Data Privacy

Your wealth data:
- ✅ Is linked to your Google login
- ✅ Is stored in your Firebase Firestore project
- ✅ Is not tracked or monitored
- ✅ Is fully in your control

## 📄 License

Private Project - Karthick Wealth-tracker

---

**Last Updated**: March 17, 2026

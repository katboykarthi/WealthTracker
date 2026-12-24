const globals = require("globals");
const react = require("eslint-plugin-react");
const hooks = require("eslint-plugin-react-hooks");
const jest = require("eslint-plugin-jest");
const a11y = require("eslint-plugin-jsx-a11y");

module.exports = [
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      globals: { ...globals.browser, process: "readonly" },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, "react-hooks": hooks, "jsx-a11y": a11y },
    rules: {
      ...require("@eslint/js").configs.recommended.rules,
      ...hooks.configs.recommended.rules,
      ...a11y.configs.recommended.rules,
      "react/jsx-uses-vars": "error",
      "react/jsx-no-undef": "error",
      "react/jsx-key": "error",
      "react/jsx-no-duplicate-props": "error",
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
    },
  },
  {
    ...jest.configs["flat/recommended"],
    files: ["src/**/*.test.{js,jsx}"],
    languageOptions: { globals: { ...globals.jest, ...globals.node } },
  },
];

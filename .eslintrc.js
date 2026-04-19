module.exports = {
  env: {
    browser: true,
    node: true,
    es6: true,
    jest: true
  },
  extends: [
    '@eslint/js',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended'
  ],
  parserOptions: {
    ecmaFeatures: {
      jsx: true
    },
    ecmaVersion: 2023,
    sourceType: 'module'
  },
  settings: {
    react: {
      version: 'detect'
    }
  },
  rules: {
    'react/react-in-jsx-scope': 'off', // Not needed for React 17+
    'react/jsx-uses-react': 'off', // Not needed for React 17+
    'semi': ['error', 'always'],
    'quotes': ['error', 'single'],
    'no-console': 'warn',
    'no-unused-vars': 'error',
    'prefer-const': 'error',
    'eqeqeq': 'error',
    'no-var': 'error'
  }
};
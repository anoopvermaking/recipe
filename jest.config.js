module.exports = {
  testEnvironment: "node",
  testMatch: ["**/tests/**/*.test.js"],
  collectCoverageFrom: ["recipe-math.js"],
  coverageThreshold: {
    global: { branches: 85, functions: 90, lines: 90, statements: 90 }
  }
};

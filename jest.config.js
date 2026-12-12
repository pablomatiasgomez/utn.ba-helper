/** @type {import('jest').Config} */
const config = {
	testEnvironment: "jsdom",
	setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
	// Automatically clear mock calls, instances, contexts and results before every test
	clearMocks: true,
	// CSS files imported from the sources are not needed in tests.
	moduleNameMapper: {
		'\\.(css|less)$': '<rootDir>/src/__mocks__/styleMock.js',
	},
	collectCoverage: true,
	collectCoverageFrom: [
		"src/**/*.js",
	],
	coverageDirectory: "coverage",
	coverageProvider: "v8",
};

export default config;

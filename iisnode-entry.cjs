// IISNode entry point for Azure App Service (Windows)
// This file is required by web.config to start the NestJS application

const fs = require('fs');
const path = require('path');

function resolveEntry() {
  // Nest output can be either dist/src/main.js or dist/main.js depending on build config.
  const candidates = [
    path.join(__dirname, 'dist', 'src', 'main.js'),
    path.join(__dirname, 'dist', 'main.js'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Unable to locate Nest build entry. Checked: ${candidates.join(', ')}`,
  );
}

// Add error handling for better diagnostics
try {
  require(resolveEntry());
} catch (error) {
  console.error('Failed to start NestJS application:', error);
  console.error('Error stack:', error.stack);
  // Re-throw to let iisnode handle it
  throw error;
}


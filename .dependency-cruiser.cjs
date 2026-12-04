const { createDepcruiseConfig } = require("@paul/code-standards/depcruise");

module.exports = createDepcruiseConfig({
  options: {
    exclude: {
      path: "(^|/)(node_modules|dist|coverage|\\.standards|\\.npm-cache|orchestrator)/|^tests/(fixtures|\\.work)/",
    },
  },
});

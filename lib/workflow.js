const yaml = require('js-yaml');

/**
 * Parse a GitHub Actions workflow YAML string into structured workflow metadata.
 */
function parseWorkflowContent(content, filename = 'workflow.yml') {
  const doc = yaml.load(content);
  if (!doc || typeof doc !== 'object') {
    return null;
  }

  const workflowName = doc.name || filename;
  const workflowEnv = doc.env && typeof doc.env === 'object' ? doc.env : {};
  const parsedJobs = [];

  if (doc.jobs && typeof doc.jobs === 'object') {
    for (const [jobId, jobData] of Object.entries(doc.jobs)) {
      if (!jobData || typeof jobData !== 'object') continue;
      const jobName = jobData.name || jobId;
      const jobEnv = jobData.env && typeof jobData.env === 'object' ? jobData.env : {};

      const steps = (jobData.steps || []).map((step, idx) => {
        const stepEnv = step.env && typeof step.env === 'object' ? step.env : {};
        return {
          id: step.id || `step-${idx + 1}`,
          name: step.name || step.run || step.uses || `Step ${idx + 1}`,
          run: step.run || null,
          uses: step.uses || null,
          env: { ...workflowEnv, ...jobEnv, ...stepEnv }
        };
      });

      parsedJobs.push({
        id: jobId,
        name: jobName,
        runsOn: jobData['runs-on'] || 'ubuntu-latest',
        env: { ...workflowEnv, ...jobEnv },
        steps
      });
    }
  }

  return {
    filename,
    name: workflowName,
    env: workflowEnv,
    jobs: parsedJobs
  };
}

/**
 * Filter a job's steps according to runMode ('all' | 'step' | 'until' | 'from').
 */
function filterSteps(steps, runMode, targetStepId) {
  if (!runMode || runMode === 'all' || !targetStepId) {
    return steps;
  }

  const idx = steps.findIndex(s => s.id === targetStepId);
  if (idx === -1) {
    return steps;
  }

  if (runMode === 'step') return [steps[idx]];
  if (runMode === 'until') return steps.slice(0, idx + 1);
  if (runMode === 'from') return steps.slice(idx);
  return steps;
}

/**
 * Build `docker exec` argument array with environment variables injected via `-e`.
 */
function buildDockerExecArgs(containerName, command, env = {}) {
  const args = ['exec', '-i'];
  if (env && typeof env === 'object') {
    for (const [key, value] of Object.entries(env)) {
      if (value !== undefined && value !== null) {
        args.push('-e', `${key}=${String(value)}`);
      }
    }
  }
  args.push(containerName, 'sh', '-c', command);
  return args;
}

module.exports = {
  parseWorkflowContent,
  filterSteps,
  buildDockerExecArgs
};

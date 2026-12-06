const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseWorkflowContent, filterSteps, buildDockerExecArgs } = require('../lib/workflow');

describe('parseWorkflowContent', () => {
  it('parses workflow, jobs, steps, and merges env with step > job > workflow precedence', () => {
    const yamlContent = `
name: CI Pipeline
env:
  NODE_ENV: test
  SHARED: from-workflow
jobs:
  build:
    name: Build & Test
    runs-on: ubuntu-22.04
    env:
      SHARED: from-job
      JOB_VAR: job-val
    steps:
      - uses: actions/checkout@v4
      - id: install
        name: Install Deps
        run: npm ci
        env:
          SHARED: from-step
          STEP_VAR: 42
`;
    const result = parseWorkflowContent(yamlContent, 'ci.yml');
    assert.equal(result.filename, 'ci.yml');
    assert.equal(result.name, 'CI Pipeline');
    assert.equal(result.jobs.length, 1);

    const job = result.jobs[0];
    assert.equal(job.id, 'build');
    assert.equal(job.name, 'Build & Test');
    assert.equal(job.runsOn, 'ubuntu-22.04');
    assert.equal(job.steps.length, 2);

    assert.equal(job.steps[0].id, 'step-1');
    assert.equal(job.steps[0].uses, 'actions/checkout@v4');
    assert.deepEqual(job.steps[0].env, {
      NODE_ENV: 'test',
      SHARED: 'from-job',
      JOB_VAR: 'job-val'
    });

    assert.equal(job.steps[1].id, 'install');
    assert.equal(job.steps[1].run, 'npm ci');
    assert.deepEqual(job.steps[1].env, {
      NODE_ENV: 'test',
      SHARED: 'from-step',
      JOB_VAR: 'job-val',
      STEP_VAR: 42
    });
  });

  it('returns null for empty YAML documents', () => {
    assert.equal(parseWorkflowContent('', 'empty.yml'), null);
  });
});

describe('filterSteps', () => {
  const steps = [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }];

  it('returns all steps for mode "all" or missing target', () => {
    assert.deepEqual(filterSteps(steps, 'all', 's2'), steps);
    assert.deepEqual(filterSteps(steps, 'step', null), steps);
    assert.deepEqual(filterSteps(steps, 'step', 'unknown'), steps);
  });

  it('filters a single step for mode "step"', () => {
    assert.deepEqual(filterSteps(steps, 'step', 's2'), [{ id: 's2' }]);
  });

  it('filters prefix steps for mode "until"', () => {
    assert.deepEqual(filterSteps(steps, 'until', 's3'), [{ id: 's1' }, { id: 's2' }, { id: 's3' }]);
  });

  it('filters suffix steps for mode "from"', () => {
    assert.deepEqual(filterSteps(steps, 'from', 's2'), [{ id: 's2' }, { id: 's3' }, { id: 's4' }]);
  });
});

describe('buildDockerExecArgs', () => {
  it('builds docker exec args without env', () => {
    assert.deepEqual(
      buildDockerExecArgs('runner-1', 'echo hi'),
      ['exec', '-i', 'runner-1', 'sh', '-c', 'echo hi']
    );
  });

  it('injects defined env variables as -e KEY=VALUE flags', () => {
    assert.deepEqual(
      buildDockerExecArgs('runner-1', 'npm test', { NODE_ENV: 'test', PORT: 3000, EMPTY: null }),
      ['exec', '-i', '-e', 'NODE_ENV=test', '-e', 'PORT=3000', 'runner-1', 'sh', '-c', 'npm test']
    );
  });
});

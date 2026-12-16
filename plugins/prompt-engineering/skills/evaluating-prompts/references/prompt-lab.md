# prompt-lab

`prompt-lab` is a Python CLI that evaluates prompt variants across OpenAI and Anthropic models with an LLM judge. Install it with `pipx install llm-prompt-lab`. Source: <https://github.com/othercodes/prompt-lab>.

## Contents

- Overview
- Experiment Structure
- File Quick Reference
- Creating Experiments
- Running Experiments
- Viewing Results
- Comparing Variants
- Cleaning Up
- Cache Management
- Experiment Design Tips
- Common Mistakes
- File formats

## Overview

Prompt-lab is a CLI tool for testing prompt variants across LLM providers using LLM-as-judge evaluation.

```text
system.md (optional) + prompt.md + inputs.yaml → LLM → response → judge.md → score
```

Create multiple variants (v1, v2, ...) to A/B test different prompt approaches against the same inputs and judge, then compare with statistical significance.

## Experiment Structure

```text
experiments/
  my-experiment/
    experiment.md       # Config: name, models, runs (required)
    judge.md            # Scoring rubric (required)
    inputs.yaml         # Shared test cases (optional)
    v1/                 # Variant (at least one required)
      prompt.md         # User message (required)
      system.md         # System message (optional)
      tools.yaml        # Tool definitions (optional)
    v2/                 # Another variant to compare
      prompt.md
```

**Fallback resolution**: `judge.md` and `inputs.yaml` are checked in the variant directory first, then the experiment directory. This enables shared test cases while allowing per-variant overrides.

## File Quick Reference

| File            | Required          | Purpose                                                 |
|-----------------|-------------------|---------------------------------------------------------|
| `experiment.md` | Yes               | YAML frontmatter: name, models, runs, hypothesis        |
| `prompt.md`     | Yes (per variant) | User message with `{{ vars }}` from inputs              |
| `system.md`     | No                | System message (persona, tool instructions)             |
| `judge.md`      | Yes               | Scoring rubric with `{{ prompt }}` and `{{ response }}` |
| `inputs.yaml`   | No                | Test cases providing template variables                 |
| `tools.yaml`    | No                | Function calling definitions                            |

## Creating Experiments

### From config file (recommended)

```bash
prompt-lab new --config spec.yaml
```

The spec format, with every field, is in "Config spec" below.

### Interactive wizard

```bash
prompt-lab new
```

### Manual creation

Create the directory structure and files by hand. Best for complex experiments.

## Running Experiments

```bash
# Run all variants in an experiment
prompt-lab run experiments/my-experiment

# Run a single variant
prompt-lab run experiments/my-experiment/v1

# Run specific model only
prompt-lab run experiments/my-experiment/v1 --model openai:gpt-4o-mini

# Skip cache (fresh API calls)
prompt-lab run experiments/my-experiment --no-cache

# Hide progress bar
prompt-lab run experiments/my-experiment -q

# Custom API key env var (format: provider:ENV_VAR)
prompt-lab run experiments/my-experiment -k openai:MY_OPENAI_KEY
```

### What happens during a run

For each `(input, run_number, model)` combination, concurrently:

1. Provider renders `prompt.md` + `system.md` with input variables via Jinja2
2. LLM generates a response (with optional tool calls)
3. Judge LLM scores the response using `judge.md` rubric
4. Result saved as JSON under `variant/results/{timestamp}/responses/`

Cache is **automatically disabled** when `runs > 1` to ensure independent responses.

## Viewing Results

### Results table

```bash
prompt-lab results experiments/my-experiment/v1
```

Shows per-input scores with mean, 95% confidence interval, and score range.

```bash
# View a specific historical run
prompt-lab results experiments/my-experiment/v1 --run 2026-01-25T19-30-00
```

### Detailed responses with judge reasoning

```bash
# All responses
prompt-lab show experiments/my-experiment/v1

# Filter by input
prompt-lab show experiments/my-experiment/v1 --input alice

# Filter by model
prompt-lab show experiments/my-experiment/v1 --model openai:gpt-4o-mini

# Combine filters
prompt-lab show experiments/my-experiment/v1 --input alice --model openai:gpt-4o-mini

# Specific historical run
prompt-lab show experiments/my-experiment/v1 --run 2026-01-25T19-30-00
```

### Results storage

```text
variant/results/{timestamp}/
  run.yaml                              # Run metadata (duration, models, counts)
  stats.yaml                            # Per-input stats (mean, CI, stddev, scores)
  responses/
    {input_id}_run{N}_{provider}-{model}.json   # Individual result
```

Each response JSON contains: `input_id`, `model`, `run_number`, `cached`, `latency_ms`, `input_tokens`, `output_tokens`, `response` (content + tool_calls), `judge` (score + reasoning).

## Comparing Variants

```bash
prompt-lab compare experiments/my-experiment
```

Shows comparison table across all variants:

- Mean score per variant with 95% confidence intervals
- Average latency
- Total runs
- **Statistical significance** via Welch's t-test (p-value)
- Experiment hypothesis

Tells you whether v1 is actually better than v2, or if the difference is just noise.

## Cleaning Up

```bash
# Clean single variant results
prompt-lab clean experiments/my-experiment/v1

# Clean all variants in an experiment
prompt-lab clean experiments/my-experiment

# Skip confirmation
prompt-lab clean experiments/my-experiment --yes
```

## Cache Management

```bash
prompt-lab cache clear
```

Cache stores LLM responses to avoid redundant API calls during development. Automatically disabled when `runs > 1`.

## Experiment Design Tips

- **Variant strategy**: Each variant tests a different prompt approach (zero-shot vs few-shot, formal vs casual, structured vs freeform, with/without CoT)
- **Statistical reliability**: Use `runs: 5+` for meaningful confidence intervals
- **Judge selection**: Use a different model family as judge to reduce self-enhancement bias, or multi-judge with `models:` (plural) in judge.md
- **Model format**: Always `provider:model` (e.g., `openai:gpt-4o-mini`, `anthropic:claude-sonnet-4-20250514`)
- **Supported providers**: `openai:*`, `anthropic:*`

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Missing `{{ prompt }}` / `{{ response }}` in judge | Required for judge to see what it's evaluating |
| Template variable not in inputs.yaml | All `{{ var }}` in prompts must have matching input fields |
| Model without provider prefix | Use `openai:gpt-4o-mini`, not `gpt-4o-mini` |
| `runs: 1` for statistical comparison | Use `runs: 5+` for confidence intervals |
| Vague rubric ("rate 0-5") | Use concrete criteria with point values. See "Writing Effective Rubrics" below |
| Same model as judge and subject | Use multi-judge or different model to reduce bias |
| No `judge.md` anywhere | Must exist in variant or experiment directory |
| No `prompt.md` in variant dir | Every variant needs a `prompt.md` |

## File formats

### experiment.md

YAML frontmatter with markdown body. The frontmatter configures the experiment; the body is optional documentation.

```yaml
---
name: my-experiment
description: Brief description of what this experiment tests
hypothesis: Concise prompts will score higher than verbose ones
models:
  - openai:gpt-4o-mini
  - anthropic:claude-sonnet-4-20250514
runs: 5
key_refs:
  openai: MY_CUSTOM_OPENAI_KEY
---

Optional markdown content describing the experiment in detail.
```

| Field | Default | Description |
|-------|---------|-------------|
| `name` | folder name | Experiment identifier |
| `description` | `""` | Brief description |
| `hypothesis` | `""` | What you're testing (displayed in results) |
| `models` | **required** | List of `provider:model` strings |
| `runs` | `5` | Runs per input per model (for statistical analysis) |
| `key_refs` | `{}` | Map of `provider: ENV_VAR` for custom API key env vars |

### prompt.md

The user message sent to the LLM. Uses Jinja2 `{{ variable }}` syntax. Each variant has its own `prompt.md`: this is what you A/B test.

**With variables:**

```markdown
Generate 5 creative product names.

Product description: {{ description }}
Seed words: {{ seeds }}

Product names:
```

**Few-shot variant** (same experiment, different approach):

```markdown
Generate 5 creative product names.

Product description: A water bottle that keeps drinks cold for 48 hours
Seed words: arctic, chill, endure
Product names: ArcticSip, ChillVault, FrostLock, EnduraCool, PolarPour

Product description: {{ description }}
Seed words: {{ seeds }}

Product names:
```

**Static prompt** (no variables needed, no inputs.yaml required):

```markdown
Tell me a joke about programming.
```

Literal braces in prompts don't need escaping: `{"result": "value"}` works fine.

Can include optional YAML frontmatter with `models:` to override experiment-level models for this variant only.

### system.md (optional)

System message setting persona and behavior. Same `{{ variable }}` support from inputs.yaml.

```markdown
You are a helpful assistant. You can check the weather using the
get_weather tool when users ask about weather conditions.

Only use the weather tool when the user is actually asking about weather.
For other questions, just respond normally without using any tools.
```

**When to use system.md:**

- Setting a persona or role for the LLM
- Providing tool usage instructions
- Separating "what the model is" from "what the user asks"

When absent, the prompt is sent as user message with no system message.

### inputs.yaml

YAML list of test cases. Each item provides variables for `prompt.md`, `system.md`, and `judge.md` templates.

```yaml
# Weather experiment inputs - mix of should/shouldn't call tools
- id: weather-paris
  message: "What's the weather like in Paris?"
  should_call_tool: true
  expected_location: "Paris"

- id: greeting
  message: "Hello, how are you?"
  should_call_tool: false
  expected_location: ""

# Product naming inputs
- id: shoes
  description: "A pair of shoes that can fit any foot size"
  seeds: "adaptable, fit, omni-fit"
  runs: 10  # Override: more runs for this important case
```

| Field      | Default           | Description                                |
|------------|-------------------|--------------------------------------------|
| `id`       | `input-N`         | Unique identifier for results              |
| `runs`     | experiment `runs` | Override runs for this specific input      |
| All others | -                 | Available as `{{ variable }}` in templates |

**Location**: Experiment level (shared across variants) or variant level (variant-specific). Variant-level takes precedence.

**If omitted**: Runs once with empty data (useful for static prompts without variables).

### judge.md

YAML frontmatter + markdown rubric. The judge is another LLM that evaluates each response.

#### Single judge

```yaml
---
model: openai:gpt-4o
score_range: [0, 5]
temperature: 0
---

You are evaluating product names for brandability and consistency.

## Scoring (start at 3, add/subtract)

### Format Consistency (-1 to +1)
- **+1**: ALL names follow identical pattern
- **0**: Minor inconsistency (4/5 match)
- **-1**: Mixed or chaotic formatting

### Brandability (-1 to +1)
- **+1**: All single CamelCase compounds (FlexiFit, OmniStep)
- **0**: Clean two-word phrases or mix of compound and multi-word
- **-1**: Names with 3+ words

## Soft Penalties
- Names including product category ("Shoes"): -0.5 per occurrence (max -1)

## Evaluation Context
**Prompt:** {{ prompt }}
**Generated Names:** {{ response }}
```

#### Multi-judge (reduces self-enhancement bias)

```yaml
---
models:
  - openai:gpt-4o-mini
  - anthropic:claude-sonnet-4-20250514
aggregation: mean
score_range: [0, 5]
temperature: 0
---

Same rubric body...
```

Use `model:` (singular) for single judge, `models:` (plural) for multi-judge.

#### Judge options

| Option             | Default         | Description                             |
|--------------------|-----------------|-----------------------------------------|
| `model`            | `openai:gpt-4o` | Single judge model                      |
| `models`           | -               | Multi-judge: list of models             |
| `aggregation`      | `mean`          | Multi-judge: `mean` or `median`         |
| `score_range`      | `[0, 5]`        | Min and max score                       |
| `temperature`      | `0`             | 0 = deterministic, higher = more varied |
| `chain_of_thought` | `true`          | Step-by-step reasoning before scoring   |

#### Available template variables

| Variable              | Description                         |
|-----------------------|-------------------------------------|
| `{{ prompt }}`        | Rendered user prompt (**required**) |
| `{{ response }}`      | LLM's text response (**required**)  |
| `{{ system_prompt }}` | Rendered system prompt              |
| `{{ tool_calls }}`    | Tool calls made by the model        |
| Any input field       | Available from inputs.yaml          |

#### Chain-of-Thought evaluation

Enabled by default. The system automatically prepends instructions for step-by-step analysis before scoring, improving alignment with human judgment. Disable with `chain_of_thought: false` for faster/cheaper evaluations.

#### Judge output format

The system automatically appends a JSON output instruction. The judge must respond with:

```json
{"score": <integer in range>, "reasoning": "<explanation>"}
```

### tools.yaml (optional)

Define tools the LLM can call. For testing function-calling prompts.

```yaml
- name: get_weather
  description: Get current weather for a location
  parameters:
    type: object
    properties:
      location:
        type: string
        description: City name (e.g., "Paris", "Tokyo")
    required:
      - location

- name: search
  description: Search the web
  parameters:
    type: object
    properties:
      query:
        type: string
```

| Field         | Required | Description                |
|---------------|----------|----------------------------|
| `name`        | Yes      | Tool/function name         |
| `description` | No       | What the tool does         |
| `parameters`  | No       | JSON Schema for parameters |

Tool calls made by the model are captured in the response and available to the judge via `{{ tool_calls }}`.

### Writing Effective Rubrics

**1. Start at a baseline, add/subtract**: More predictable than absolute scoring:

```markdown
## Scoring (start at 3, add/subtract)
### Criterion A (-1 to +1)
```

**2. Use concrete criteria**: Not "is it good?" but "+2 if ALL names are CamelCase compounds":

```markdown
# Bad:  "Rate the quality"
# Good: "+2 if ALL names are single CamelCase compounds (FlexiFit, OmniStep)"
```

**3. Soft penalties for anti-patterns**: Capped to prevent runaway deductions:

```markdown
- Names including product category: -0.5 per occurrence (max -1)
```

**4. Include score guide**: Anchors the judge's expectations:

```markdown
## Score Guide
- **5**: Exceptional
- **4**: Good
- **3**: Average
- **2**: Below average
- **0-1**: Poor
```

**5. For tool-use experiments**: Include tool_calls and define expected behavior:

```markdown
**Tool calls made:** {{ tool_calls }}
- If weather question: Should call `get_weather` with correct location → 5
- If non-weather question: Should NOT call any tool → 5
```

**6. Multi-judge for fairness**: When testing GPT responses, add Claude as judge (and vice versa) to reduce self-enhancement bias.

### Config spec

Complete spec with all fields:

```yaml
# Required
name: experiment-name          # Will be slugified (spaces → hyphens)
models:                        # At least one required
  - openai:gpt-4o-mini
  - anthropic:claude-sonnet-4-20250514
variants:                      # At least one required
  v1:
    prompt: "Prompt text with {{ var }}"     # Required per variant
    system: "Optional system prompt"         # Optional
    description: "What this variant tests"   # Optional
    tools:                                   # Optional
      - name: tool_name
        description: What it does
        parameters: { type: object, properties: { ... } }

# Optional
description: What the experiment tests
hypothesis: Expected outcome
runs: 5                        # Default: 5
path: experiments              # Default: experiments
key_refs:                      # Custom API key env vars
  openai: MY_CUSTOM_OPENAI_KEY

inputs:                        # Default: [{ id: default }]
  - id: case-1
    field: value

judge:                         # All optional with defaults
  model: openai:gpt-4o        # Default judge model
  models: [...]                # Multi-judge (overrides model)
  aggregation: mean            # mean or median
  score_range: [0, 5]
  temperature: 0.0
  chain_of_thought: true
  rubric: |                    # Must include {{ prompt }} and {{ response }}
    Evaluation rubric text
```

#### Validation rules

- `name` is slugified: spaces become hyphens
- Each model must use `provider:model` format
- Each input must have a string `id`
- Template variables `{{ var }}` in prompts must match fields from inputs
- Judge rubric (if provided) must contain `{{ prompt }}` and `{{ response }}`
- Target directory must not already exist

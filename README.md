# KV cache offloading, explained

An interactive explainer for KV cache offloading in the llm-d stack: the vLLM `OffloadingConnector`, CPU and storage tiers, eviction and promotion, KV events, and how the llm-d Router scores cache hits in each tier. It covers upstream llm-d and vLLM and downstream Open Data Hub (`LLMInferenceService.spec.kvCacheOffloading`).

Live page: https://aneeshkp.github.io/kv-caching-offloading-explainer/

Part of a series with the [llm-d Router explainer](https://aneeshkp.github.io/llm-d-router-explainer/) and the [llm-d Batch Gateway explainer](https://aneeshkp.github.io/llm-d-batch-gateway-explainer/).

## Build

`index.html` is generated. Edit the files in `src/`, then run:

```bash
python3 src/build.py   # writes index.html
python3 src/og.py      # writes og-image.png (needs Pillow and the Inter fonts)
```

- `src/head.html`, `src/body.html`: page markup (`{{CSS}}` and `{{JS}}` are filled in by the build)
- `src/ref.css`, `src/kv.css`: styles
- `src/data.js`: facts, config snippets and benchmark numbers, each with its source
- `src/app.js`: the building blocks, tier animation, sizing calculator, benchmark chart, router scorer and config tabs

Deep links: `#blocks`, `#tiers` (plays the animation), `#inside`, `#size`, `#bench`, `#router`, `#ranker`, `#config`, `#metrics`, `#updown`.

## Sources

Researched in December 2026 against vLLM main (`docs/features/kv_offloading_usage.md`, `vllm/v1/kv_offload`), llm-d main (`docs/architecture/kv-management`, `guides/tiered-prefix-cache`, `guides/p2p-kv-cache-sharing`), llm-d-router v1.1.0 and main (`pkg/kvcache`), llm-d-kv-cache (`kv_connectors/pvc_evictor`), opendatahub-io/kserve (`pkg/apis/serving/v1alpha2`, `pkg/controller/v1alpha2/llmisvc/workload_kvcache.go`) and Red Hat's [OpenShift AI 3.5 benchmark](https://developers.redhat.com/articles/2026/11/02/benchmarking-tiered-kv-cache-offloading-h100-gpus-openshift-ai-3-5). The animation is an illustration of the policies in the code with tiny tiers; flags, defaults and YAML are copied from the projects.

/* All facts below are from the sources named in each entry. */
const BLOCKS=[
{name:'GPU KV cache',sub:'paged blocks in HBM',layer:'ms',lt:'vLLM',
 what:'vLLM keeps each request\'s keys and values in fixed-size blocks in GPU memory. With prefix caching (on by default in vLLM V1), every full block gets a hash that chains the parent block\'s hash, the block\'s tokens and extra keys such as a LoRA name or image id. Two requests that start with the same tokens produce the same hashes, so the second one reuses the blocks. When a request finishes, its blocks stay cached but evictable, and the GPU frees them when new requests need room.',
 up:'Nothing to turn on. GPU cache size comes from <code>--gpu-memory-utilization</code> and the model; <code>--block-size</code> sets tokens per block.',
 dn:'The same vLLM inside the <code>LLMInferenceService</code> pods. Offloading is added on top of this, never instead of it.',
 yt:'How a block key is formed (simplified)',yaml:`block 0: hash(NONE_HASH, tokens[0:B],   extra_keys)
block 1: hash(block0,    tokens[B:2B],  extra_keys)
block 2: hash(block1,    tokens[2B:3B], extra_keys)
...
# B = block size in tokens. NONE_HASH is a fixed seed,
# so identical prompts give identical keys on every pod.`},
{name:'KV connector API',sub:'the plug-in point',layer:'ms',lt:'vLLM',
 what:'vLLM\'s KV connector interface lets a plugin load KV into GPU blocks before a step and save KV out after it. You pick a connector with <code>--kv-transfer-config</code>. Offloading uses <code>kv_role: kv_both</code> because the same pod both stores and loads. Two shortcut flags do the same for simple cases: <code>--kv-offloading-size</code> (GiB, the total across tensor-parallel ranks) and <code>--kv-offloading-backend</code> (<code>native</code> or <code>lmcache</code>).',
 up:'Set the flag or the JSON on <code>vllm serve</code>. The llm-d guides use the full JSON.',
 dn:'The ODH controller writes the JSON for you and puts it in the <code>KSERVE_KV_TRANSFER_ARGS</code> environment variable of the main container.',
 yt:'Shortcut flags (vllm/config/cache.py)',yaml:`vllm serve Qwen/Qwen3-32B \\
  --tensor-parallel-size 2 \\
  --kv-offloading-size 300 \\
  --kv-offloading-backend native
# 300 GiB in total, split across the 2 TP ranks.
# native -> OffloadingConnector, lmcache -> LMCacheMPConnector`},
{name:'CPU tier',sub:'OffloadingConnector, CPUOffloadingSpec',layer:'ms',lt:'vLLM',
 what:'The default spec. Completed prompt blocks are copied by DMA (<code>cudaMemcpyAsync</code>) into pinned host memory as soon as they are computed, overlapping with the next step. On a hit, chunks are copied back into GPU blocks. When the tier is full, the LRU policy (or ARC) evicts. <code>cpu_bytes_to_use</code> is required and is the total across workers.',
 up:'The llm-d guide gives Qwen3-32B on 2 × H100 a 300 GiB CPU tier per pod, about 3.8 times its HBM KV cache. The tier lives in <code>/dev/shm</code>, so the pod asks for 360Gi of memory with a 400Gi limit.',
 dn:'<code>spec.kvCacheOffloading.cpu: "10Gi"</code> becomes <code>cpu_bytes_to_use</code>. The controller grows <code>/dev/shm</code> by 120% of that value (annotation <code>internal.serving.kserve.io/kv-cache-shm-percent-of-cpu</code>). You still set the container memory limit yourself.',
 yt:'llm-d guide, native CPU (patch-vllm.yaml)',yaml:`--kv-transfer-config '{"kv_connector":"OffloadingConnector",
  "kv_role":"kv_both",
  "kv_connector_extra_config":{"cpu_bytes_to_use":322122547200}}'
# 322122547200 bytes = 300 GiB
resources:
  requests: {memory: 360Gi}
  limits:   {memory: 400Gi}`},
{name:'Storage tiers',sub:'TieringOffloadingSpec',layer:'st',lt:'storage',
 what:'CPU stays the primary tier and the only one that touches the GPU. Secondary tiers sit behind it: <code>fs</code> (any POSIX filesystem: local NVMe, NFS, CephFS, Lustre), <code>obj</code> (S3, Azure Blob or Infinia through NIXL), <code>p2p</code> (pull from another pod\'s CPU tier) or your own. A chunk stored to CPU is cascaded to each secondary tier. A chunk found only on storage is first promoted to CPU, then loaded to the GPU. Files are named by block hash, so pods that share a volume share the cache.',
 up:'The guide\'s <code>VARIANT=fs</code> uses a 100 GiB CPU tier and an RWX PVC at <code>/mnt/files-storage</code> with 16 read and 16 write threads and 256-token blocks. The fs tier never deletes files; run the PVC evictor or let the storage system clean up.',
 dn:'<code>secondary: [{fileSystem: {emptyDir: {size}}}]</code> or <code>{pvc: {spec}}</code> (one PVC per pod) or <code>{pvc: {ref: {name, path}}}</code> (an existing PVC, RWX to share across replicas). Only filesystem tiers so far. The controller adds a PVC evictor for PVC tiers.',
 yt:'llm-d guide, VARIANT=fs (patch-vllm.yaml)',yaml:`{"kv_connector":"OffloadingConnector","kv_role":"kv_both",
 "kv_connector_extra_config":{
   "spec_name":"TieringOffloadingSpec",
   "cpu_bytes_to_use":107374182400,
   "block_size":256,
   "secondary_tiers":[{"type":"fs",
     "root_dir":"/mnt/files-storage",
     "n_read_threads":16,"n_write_threads":16}]}}
env: PYTHONHASHSEED=42`},
{name:'Other connectors',sub:'LMCache and Mooncake Store',layer:'st',lt:'storage',
 what:'Instead of vLLM\'s native connector you can plug in LMCache (its own CPU and storage backends) or Mooncake Store (a distributed KV pool over RDMA with a master service that evicts at a 95% high watermark). Mooncake runs embedded, with each vLLM pod contributing memory, or as a standalone store with clients owning DRAM and SSD.',
 up:'The tiered guide supports <code>CONNECTOR=native</code> (default), <code>lmcache-connector</code> and <code>mooncake-store</code>. llm-d recommends native first and Mooncake when cross-pod sharing matters and RDMA is available.',
 dn:'<code>kvCacheOffloading</code> always configures vLLM\'s native <code>OffloadingConnector</code>. Another connector means passing your own vLLM arguments in the pod template.',
 yt:'llm-d guide, LMCache CPU (patch-vllm.yaml)',yaml:`- "--kv-transfer-config"
- '{"kv_connector":"LMCacheConnectorV1","kv_role":"kv_both"}'
env:
- {name: LMCACHE_MAX_LOCAL_CPU_SIZE, value: "100.0"}
- {name: PYTHONHASHSEED, value: "123"}
resources: {limits: {memory: 500Gi}}`},
{name:'KV events',sub:'telling the outside world',layer:'ms',lt:'vLLM',
 what:'With <code>--kv-events-config</code>, vLLM publishes <code>BlockStored</code>, <code>BlockRemoved</code> and <code>AllBlocksCleared</code> over ZMQ. Each event has a <code>medium</code>: <code>GPU</code>, <code>CPU</code> or <code>STORAGE</code>. Offloaded CPU events carry real block hashes only with <code>self_describing_kv_events: true</code>. The fs and obj tiers publish <code>STORAGE</code> events only with <code>enable_kv_events: true</code>, and can add <code>locality</code> (<code>LOCAL</code> or <code>REMOTE</code>).',
 up:'Needed only for the router\'s precise path. The P2P sharing guide turns all of it on.',
 dn:'The default ODH router config uses the approximate path, so offloading does not need events there.',
 yt:'llm-d P2P guide (patch-vllm.yaml)',yaml:`--kv-transfer-config '{"kv_connector":"OffloadingConnector",
  "kv_role":"kv_both","kv_connector_extra_config":{
  "spec_name":"TieringOffloadingSpec",
  "cpu_bytes_to_use":94489280512,
  "offload_prompt_only":false,
  "self_describing_kv_events":true,
  "secondary_tiers":[{"type":"p2p","host":"$(POD_IP)","port":7777}]}}'
--kv-events-config '{"enable_kv_cache_events":true,
  "publisher":"zmq","endpoint":"$(KV_EVENTS_ENDPOINT)",
  "topic":"kv@openai/gpt-oss-120b"}'`},
{name:'Prefix index',sub:'where the router keeps track',layer:'pk',lt:'llm-d Router',
 what:'The router keeps a map from block hash to the pods (and tiers) that hold it. The approximate producer fills it from its own routing decisions, with an LRU per pod sized to that pod\'s capacity (default 64-token blocks, 31,250 blocks per server, auto-tuned from what the model server reports). The precise producer fills it from KV events, in memory, cost-aware or in Redis/Valkey, with optional speculative entries (2 s TTL) for requests just routed.',
 up:'Pick a producer in <code>EndpointPickerConfig</code>. The tiered guide runs two approximate producers, one per tier.',
 dn:'ODH\'s default router config uses <code>approx-prefix-cache-producer</code>, unchanged when you turn offloading on.',
 yt:'llm-d tiered guide, router values (trimmed)',yaml:`- type: approx-prefix-cache-producer
  name: gpu-prefix-cache-producer
  parameters:
    capacityTiers: [hbm]
- type: approx-prefix-cache-producer
  name: cpu-prefix-cache-producer
  parameters:
    autoTune: false
    # 300 GiB / (64 tokens x 256 KiB) = 19200
    lruCapacityPerServer: 19200`},
{name:'Tier-aware scoring',sub:'prefix-cache-scorer',layer:'pk',lt:'llm-d Router',
 what:'The scorer turns a pod\'s match into a number between 0 and 1: matched blocks divided by prompt blocks, optionally blended with a match-length term. On the precise path the matched count is already weighted by tier, so a prefix held in CPU scores 0.8 of the same prefix in GPU. With the approximate two-producer setup, the GPU and CPU scorers each add their own score.',
 up:'Add one <code>prefix-cache-scorer</code> per producer to the scheduling profile, next to queue and KV utilization scorers. Tier weights are set in <code>kvCacheBackendConfigs</code>.',
 dn:'ODH routes with <code>prefix-cache-affinity-filter</code> and <code>token-load-scorer</code> by default; a custom router config can add tier scorers.',
 yt:'Tier weights (precise producer, P2P guide)',yaml:`- type: precise-prefix-cache-producer
  parameters:
    indexerConfig:
      kvCacheBackendConfigs:
      - name: gpu
        weight: 1.0
      - name: cpu
        weight: 0.9   # default is 0.8
    tokenProcessorConfig:
      blockSizeTokens: 64`}
];

/* models for the sizing calculator: KV bytes per token at bf16 = 2*L*H_kv*D*2 */
const MODELS=[
 {id:'qwen3-32b',name:'Qwen3-32B',l:64,h:8,d:128},
 {id:'llama31-8b',name:'Llama 3.1 8B',l:32,h:8,d:128},
 {id:'llama31-70b',name:'Llama 3.1 70B',l:80,h:8,d:128},
 {id:'qwen25-7b',name:'Qwen2.5-7B (ODH sample)',l:28,h:4,d:128}
];

/* Red Hat OpenShift AI 3.5 benchmark, single replica unless noted */
const BENCH={
 nemo:{name:'Nemotron-Ultra-253B FP8',hw:'8 × H100, one replica, 256 GB CPU tier',
  rows:[['No offload',0.13,'1×'],['CPU',0.44,'3.3×'],['CPU + local NVMe',0.76,'5.7×'],['CPU + CephFS',0.77,'5.8×']],
  ttft:'Mean time to first token fell from 59.7 s with no offload to 9.6 s with CPU plus NVMe or CephFS.',
  note:'The model\'s KV working set did not fit in the CPU tier, so the storage tier added most of the gain. With 2 replicas on CephFS: 1.17 req/s and 1.8 s mean TTFT.'},
 qwen:{name:'Qwen3.6-35B-A3B (MoE)',hw:'2 × H100, one replica, 64 GB CPU tier',
  rows:[['No offload',0.58,'1×'],['CPU',1.17,'2×'],['CPU + local NVMe',1.29,''],['CPU + CephFS',1.28,'']],
  ttft:'Mean time to first token fell from 34.1 s to 15.4 s with the CPU tier alone.',
  note:'The working set mostly fit in CPU, so CPU gave most of the gain. With 2 replicas on CephFS the cache hit rate stayed at 75 to 79%, while CPU only fell from 73% to 63% at concurrency 128.'},
 gemma:{name:'Gemma 4 31B',hw:'2 × H100, one replica, 64 GB CPU tier',
  rows:[['No offload',0.06,'1×'],['CPU',0.12,'2×'],['CPU + local NVMe',0.18,'3×'],['CPU + CephFS',0.18,'3.1×']],
  ttft:'Mean time to first token was 27.5 s with no offload and 3.3 s with CPU plus CephFS.',
  note:'The authors say GPU memory allocation limited Gemma, so right-sizing it comes first. Gemma 4 with the native connector also needs --no-disable-hybrid-kv-cache-manager (llm-d docs).'}
};
const XOVER=[['Nemotron-Ultra-253B','0.20 ms','71 tokens','2,255 tokens'],['Qwen3.6-35B-A3B','0.13 ms','18 tokens','1,992 tokens'],['Gemma 4 31B','0.17 ms','83 tokens','2,653 tokens']];

/* router scorer presets: each pod = 8 cells, 0 none, 1 gpu, 2 cpu, 3 storage */
const TIERS=[{n:'not cached',w:0,c:'var(--line)'},{n:'GPU',w:1.0,c:'var(--pink)'},{n:'CPU',w:0.8,c:'#f5a623'},{n:'storage',w:0.6,c:'#7fb6c8'}];
const RPRESETS=[
 {name:'GPU vs CPU',sub:'same prefix, two tiers',pods:[[1,1,1,1,0,0,0,0],[2,2,2,2,2,2,2,2],[0,0,0,0,0,0,0,0]]},
 {name:'Long storage hit',sub:'depth beats speed',pods:[[1,1,0,0,0,0,0,0],[3,3,3,3,3,3,3,3],[2,2,2,0,0,0,0,0]]},
 {name:'Broken chain',sub:'a gap stops the match',pods:[[1,1,0,1,1,1,1,1],[2,2,2,2,0,0,0,0],[0,1,1,1,1,1,1,1]]},
 {name:'Mixed tiers',sub:'best tier per block',pods:[[1,1,2,2,3,3,0,0],[2,2,2,2,2,2,0,0],[1,1,1,1,0,0,0,0]]}
];

const CONFIGS=[
{id:'flag',name:'vLLM: two flags',src:'vllm/config/cache.py and vllm/config/vllm.py',
 text:'The quickest way to try it. <code>--kv-offloading-size</code> is in GiB and is the total across tensor-parallel ranks (the llm-d docs say GB; the code multiplies by 2<sup>30</sup>). <code>native</code> maps to <code>OffloadingConnector</code>, <code>lmcache</code> to <code>LMCacheMPConnector</code>.',
 code:`vllm serve Qwen/Qwen3-32B \\
  --tensor-parallel-size 2 \\
  --kv-offloading-size 300 \\
  --kv-offloading-backend native`},
{id:'cpu',name:'vLLM: CPU tier JSON',src:'vLLM docs/features/kv_offloading_usage.md',
 text:'The full form. Only <code>cpu_bytes_to_use</code> is required. Defaults: <code>eviction_policy</code> lru, <code>store_trigger</code> on_compute, <code>offload_prompt_only</code> true, <code>block_size</code> the GPU block size (must be a multiple of it), <code>blocks_per_chunk</code> 1, <code>store_threshold</code> 0, <code>max_tracker_size</code> 64000, <code>async_init</code> false, <code>self_describing_kv_events</code> false.',
 code:`vllm serve <model> \\
  --kv-transfer-config '{
    "kv_connector": "OffloadingConnector",
    "kv_role": "kv_both",
    "kv_connector_extra_config": {
      "block_size": 64,
      "cpu_bytes_to_use": 1000000000
    }
  }'`},
{id:'fs',name:'vLLM: CPU + filesystem',src:'vLLM docs/features/kv_offloading_usage.md',
 text:'Secondary tiers are listed in order; tier 0 is checked before tier 1. fs defaults: 16 read and 16 write threads, <code>access_mode</code> readwrite (use <code>read</code> for a pod that only loads), <code>enable_kv_events</code> false. Files go under <code>root_dir/&lt;model&gt;_&lt;digest&gt;_r&lt;rank&gt;/…/&lt;hash&gt;.bin</code>. Secondary tiers are not supported on multi-node engines.',
 code:`vllm serve <model> \\
  --kv-transfer-config '{
    "kv_connector": "OffloadingConnector",
    "kv_role": "kv_both",
    "kv_connector_extra_config": {
      "spec_name": "TieringOffloadingSpec",
      "cpu_bytes_to_use": 10737418240,
      "block_size": 16,
      "eviction_policy": "lru",
      "secondary_tiers": [
        {
          "type": "fs",
          "root_dir": "/mnt/kv_cache",
          "n_read_threads": 32,
          "n_write_threads": 16
        }
      ]
    }
  }'`},
{id:'obj',name:'vLLM: CPU + object store',src:'vLLM docs/features/kv_offloading_usage.md',
 text:'<code>client</code> is <code>nixl-obj</code> (S3-compatible, default), <code>nixl-azure-blob</code> or <code>nixl-infinia</code>. <code>store_config</code> needs <code>bucket</code> and <code>endpoint_override</code>; empty credentials fall back to the AWS SDK chain, so workload identity works. <code>io_threads</code> defaults to 4. The tier checks the bucket at startup and fails fast if it cannot reach it.',
 code:`"secondary_tiers": [
  {
    "type": "obj",
    "store_config": {
      "bucket": "kv",
      "endpoint_override": "s3.example:9000"
    }
  }
]
# client defaults to nixl-obj; scheme defaults to http`},
{id:'guide',name:'llm-d tiered guide',src:'llm-d/llm-d guides/tiered-prefix-cache',
 text:'Qwen3-32B, 2 replicas, TP=2 on H100. Choose <code>CONNECTOR</code> (native, lmcache-connector, mooncake-store) and <code>VARIANT</code> (cpu or fs). When you change the tier size, change the pod memory and the router\'s <code>lruCapacityPerServer</code> too: CPU tier bytes per pod ÷ (64 × KV bytes per token). vLLM releases up to v0.32.0 do not report the CPU tier size to the router, which is why it is set by hand.',
 code:`# Router: two approximate producers, two prefix scorers
schedulingProfiles:
- name: default
  plugins:
  - pluginRef: queue-scorer
  - pluginRef: kv-cache-utilization-scorer
  - pluginRef: gpu-prefix-cache-scorer
  - pluginRef: cpu-prefix-cache-scorer
  - pluginRef: no-hit-lru-scorer

# lruCapacityPerServer by overlay (Qwen3-32B)
# native, cpu:  300 GiB -> 19200
# native, fs:   100 GiB ->  6400`},
{id:'moon',name:'Mooncake Store',src:'llm-d guides/tiered-prefix-cache, CONNECTOR=mooncake-store',
 text:'Needs RDMA (<code>rdma/ib</code>) for production speed. Embedded mode: each vLLM pod contributes <code>global_segment_size</code> to the shared pool. The Mooncake master evicts when the pool reaches 95% (<code>eviction_high_watermark_ratio</code>), freeing 5% at a time.',
 code:`--kv-transfer-config '{"kv_connector":"MooncakeStoreConnector",
  "kv_role":"kv_both"}'
env:
- {name: MOONCAKE_CONFIG_PATH, value: /etc/mooncake/mooncake_config.json}
- {name: PYTHONHASHSEED, value: "0"}
# mooncake_config.json
{"mode": "embedded",
 "metadata_server": "P2PHANDSHAKE",
 "master_server_address": "mooncake-master-store.mooncake.svc.cluster.local:50051",
 "global_segment_size": "80GB",
 "local_buffer_size": "4GB",
 "protocol": "rdma"}`},
{id:'odh',name:'ODH LLMInferenceService',src:'opendatahub-io/kserve docs/samples/llmisvc/kv-cache-offloading',
 text:'One field on the resource. <code>cpu</code> is a Kubernetes quantity. <code>evictionPolicy</code> is lru (default) or arc. <code>secondary</code> is an ordered list; today only <code>fileSystem</code> with <code>emptyDir</code> or <code>pvc</code>. The same field works under <code>spec.prefill</code> for prefill/decode split. Set the memory limit to cover the CPU tier yourself.',
 code:`apiVersion: serving.kserve.io/v1alpha2
kind: LLMInferenceService
metadata:
  name: qwen2-7b-kv-cache-offloading
spec:
  model:
    uri: hf://Qwen/Qwen2.5-7B-Instruct
    name: Qwen/Qwen2.5-7B-Instruct
  router:
    scheduler: {}
    route: {}
    gateway: {}
  template:
    containers:
    - name: main
      resources:
        limits: {cpu: "8", memory: 74Gi, nvidia.com/gpu: "1"}
        requests: {cpu: "4", memory: 42Gi, nvidia.com/gpu: "1"}
  kvCacheOffloading:
    cpu: "10Gi"
    evictionPolicy: lru
    secondary:
    - fileSystem:
        emptyDir:
          size: "100Gi"`},
{id:'odhgen',name:'ODH: what the controller writes',src:'opendatahub-io/kserve workload_kvcache.go',
 text:'From the resource above the controller builds this JSON and passes it in <code>KSERVE_KV_TRANSFER_ARGS</code>. Secondary tier <i>i</i> is mounted at <code>/mnt/kv-cache-&lt;i&gt;</code>. An emptyDir tier also gets an ephemeral-storage request of the same size. A <code>pvc.spec</code> tier gets a PVC evictor sidecar; a shared <code>pvc.ref</code> tier gets an evictor Deployment.',
 code:`{"kv_connector":"OffloadingConnector",
 "kv_role":"kv_both",
 "kv_connector_extra_config":{
   "spec_name":"TieringOffloadingSpec",
   "cpu_bytes_to_use":10737418240,
   "eviction_policy":"lru",
   "secondary_tiers":[
     {"type":"fs","root_dir":"/mnt/kv-cache-0"}]}}
# /dev/shm sizeLimit grows by 10Gi x 120% = 12Gi`}
];

const METRICS=[
 ['vllm:kv_offload_store_bytes_total','Bytes written to the offload tiers. Above zero after a burst means stores work.'],
 ['vllm:kv_offload_load_bytes_total','Bytes loaded back to the GPU. Above zero means hits are being served from offload.'],
 ['vllm:external_prefix_cache_queries_total','Prompt tokens looked up in the offload tiers.'],
 ['vllm:external_prefix_cache_hits_total','Of those, tokens found. Hits ÷ queries is your offload hit rate.'],
 ['vllm:kv_offload_cpu_cache_resident_perc','How full the CPU tier is. 1.0 means every chunk slot holds KV.'],
 ['vllm:kv_offload_cpu_cache_usage_perc','Not fullness: the share of chunks pinned by transfers in flight. Near 1.0 for long means stores may be dropped.'],
 ['vllm:kv_offload_cpu_chunk_evictions_total','Chunks evicted for room, split by whether anyone ever used them.'],
 ['vllm:kv_offload_allocation_failure_total','Stores that could not get CPU space.'],
 ['vllm:kv_offload_tiering_*','Per secondary tier: chunk queries, chunk hits, bytes read and written.'],
 ['vllm:kv_offload_config_info','Labels with the CPU tier\'s chunk count and size in tokens, useful for sizing the router.']
];

const GOTCHAS=[
 ['GiB, not GB','<code>--kv-offloading-size 100</code> is 100 GiB, summed over tensor-parallel ranks. <code>cpu_bytes_to_use</code> is in bytes, also the total.'],
 ['The CPU tier is pod memory','The native CPU tier is pinned host memory in <code>/dev/shm</code>. Raise the pod memory limit and the shm size limit with it, or the pod is killed.'],
 ['Same hashes on every pod','Sharing a storage tier needs identical block keys. vLLM\'s default hash uses a fixed seed, but the xxhash options need the same <code>PYTHONHASHSEED</code> everywhere. The llm-d guides set it on every pod anyway (42, 123, 0), and Mooncake requires it.'],
 ['The fs tier never deletes','vLLM writes files but does not evict them. On a PVC, run the PVC evictor (cleans from 85% full down to 70%) or use storage that expires old files.'],
 ['Size the router with the tier','With the approximate path, <code>lruCapacityPerServer</code> must match the CPU tier, or the router believes pods hold more or less than they do.'],
 ['Bigger blocks, fewer hits','Larger <code>block_size</code> (256 to 512 tokens) makes storage I/O efficient but a hit needs a longer shared prefix.']
];

const UD=[
 ['How you turn it on','<code>--kv-transfer-config</code> JSON or <code>--kv-offloading-size</code> on vLLM; the llm-d guide ships kustomize overlays per connector and variant.','<code>spec.kvCacheOffloading</code> on the <code>LLMInferenceService</code>; the controller writes the JSON.'],
 ['Connectors','Native OffloadingConnector, LMCache, Mooncake Store; SGLang HiCache on the SGLang path.','Native OffloadingConnector only, through the field. Others by passing your own arguments.'],
 ['CPU tier','<code>cpu_bytes_to_use</code>; you size <code>/dev/shm</code> and memory.','<code>cpu</code> quantity; controller adds 120% of it to <code>/dev/shm</code>; you set the memory limit.'],
 ['Secondary tiers','fs, obj, p2p or custom, in any order.','<code>fileSystem</code> only: <code>emptyDir</code>, per-pod <code>pvc.spec</code>, or shared <code>pvc.ref</code>.'],
 ['Cleaning up storage','Deploy the PVC evictor from llm-d-kv-cache yourself.','Added for PVC tiers: a sidecar for <code>pvc.spec</code>, a Deployment for <code>pvc.ref</code>.'],
 ['Router','Tiered guide: two approximate producers and scorers for GPU and CPU; precise producer with tier weights when you use KV events.','Default router config is unchanged by offloading: approximate producer, affinity filter and token-load scorer.'],
 ['Prefill/decode split','Configure each role\'s vLLM args.','<code>spec.prefill.kvCacheOffloading</code> configures the prefill pods.']
];

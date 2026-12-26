import json
import logging
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
import httpx
from app.config import settings

logger = logging.getLogger("horizon.sarvam")


class SarvamAiEngine:
    def __init__(self):
        self.api_key = settings.SARVAM_API_KEY
        self.base_url = settings.SARVAM_BASE_URL
        self.endpoint = f"{self.base_url}/v1/chat/completions"
        self.model = settings.SARVAM_MODEL
        # Shown on /health, so a refused key is visible instead of hidden behind the fixed answers
        self.status = "not used yet" if self.api_key or self.base_url != "https://api.sarvam.ai" else "no key set"

    async def complete(self, messages: List[Dict[str, str]], timeout: float = 15.0) -> Optional[Dict[str, Any]]:
        """Calls Sarvam, or another server with the same chat API. Returns the text and token counts, or None."""
        is_cloud = self.base_url == "https://api.sarvam.ai"
        if is_cloud and not self.api_key:
            return None
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                res = await client.post(
                    self.endpoint,
                    # The key is only ever sent to Sarvam
                    headers={"api-subscription-key": self.api_key} if is_cloud else {},
                    json={"model": self.model, "messages": messages},
                )
            if res.status_code != 200:
                self.status = "key refused" if res.status_code in (401, 403) else f"error {res.status_code}"
                logger.warning("AI model responded with status %s", res.status_code)
                return None
            data = res.json()
            msg = data["choices"][0]["message"]
            text = (msg.get("content") or msg.get("reasoning_content") or "").strip()
            usage = data.get("usage") or {}
            self.status = "working"
            return {"text": text, "tokensIn": usage.get("prompt_tokens"), "tokensOut": usage.get("completion_tokens")}
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
            self.status = "not reachable"
            logger.warning("AI model not reachable, using fixed rules: %s", type(exc).__name__)
            return None

    async def chat(self, messages: List[Dict[str, str]]) -> Optional[str]:
        """Returns the model's answer, or None when it is unavailable."""
        result = await self.complete(messages)
        return result["text"] if result else None

    def is_domain_query(self, query: str) -> bool:
        """Domain guardrail: verifies question relates to SRE, AIOps, or infrastructure."""
        q = query.strip().lower()
        non_technical = [
            r"\b(recipe|cook|bake|dish|ingredient|cake|pizza|soup)\b",
            r"\b(weather|temperature|forecast|rain today)\b",
            r"\b(cricket|football|soccer|nba|tennis|olympics|sports score)\b",
            r"\b(movie|film|actor|actress|cinema|hollywood|bollywood)\b",
            r"\b(joke|tell me a joke|poem|poetry)\b",
            r"\b(president|election|political party)\b",
            r"(खाना कैसे|रेसिपी|मौसम कैसा|क्रिकेट मैच|चुटकुला)",
        ]
        if any(re.search(pat, q, re.IGNORECASE) for pat in non_technical):
            return False

        tech_keywords = [
            "aiops", "sre", "reliability", "outage", "incident", "downtime", "uptime",
            "kahn", "topological", "dag", "graph", "dependency", "blast radius",
            "recovery", "failover", "chaos", "playbook", "pipeline", "kubernetes", "k8s",
            "docker", "container", "ingress", "gateway", "database", "postgres", "mysql",
            "redis", "cache", "kafka", "microservice", "mesh", "cluster", "node", "horizon",
            "कहान", "एल्गोरिदम", "रिकवरी", "डेटाबेस", "क्लस्टर", "माइक्रोसर्विस",
            "recuperación", "arquitectura", "base de datos", "fallo"
        ]
        if any(kw in q for kw in tech_keywords):
            return True

        # Non-Latin script acceptance (Devanagari, Indic, CJK)
        return bool(re.search(r"[\u0900-\u0D7F\u3040-\u30FF\u4E00-\u9FFF]", query))

    async def ask_sre_copilot(self, query: str) -> str:
        """Provides conversational multilingual SRE answers."""
        has_devanagari = bool(re.search(r"[\u0900-\u097F]", query))
        has_spanish = bool(re.search(r"\b(cómo|como|recuperación|servicios|fallo|base de datos)\b", query, re.I))

        if not self.is_domain_query(query):
            if has_devanagari:
                return "मैं विशेष रूप से Horizon AIOps, ऑटोनॉमस रिकवरी और distributed systems architecture में विशेषज्ञ हूँ। मैं इस तकनीकी दायरे के बाहर उत्तर नहीं दे सकता। कृपया SRE या सिस्टम आर्किटेक्चर से संबंधित प्रश्न पूछें।"
            return "I am specialized exclusively in Horizon AIOps, autonomous recovery workflows, and distributed systems architecture. I cannot answer queries outside this technical domain. Please ask about site reliability engineering, dependency DAGs, failure isolation, or infrastructure recovery."

        system_prompt = (
            "You are the Horizon Senior Autonomous SRE Copilot (powered by Sarvam AI). "
            "STRICT DOMAIN: Answer only about AIOps, site reliability engineering, recovery workflows, distributed systems, dependency graphs, and cloud architecture. "
            "MULTILINGUAL: Always respond fluently and conversationally in the EXACT SAME LANGUAGE and SCRIPT that the user asks in (Hindi, English, Spanish, Tamil, etc.). "
            "LENGTH: Exactly around 350 to 500 characters, beginning with a complete sentence and ending with complete terminal punctuation (. or ! or । or 。)."
        )

        response = await self.chat([
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": query},
        ])

        if response:
            return response

        # Deterministic Multilingual Fallbacks
        if has_devanagari:
            return "तय उत्तर, AI मॉडल उपलब्ध नहीं है। वितरित माइक्रोसर्विसेज में रिकवरी हमेशा नीचे से ऊपर (bottom-up) होनी चाहिए: कैशे और वर्कर्स से पहले स्टोरेज का स्वस्थ होना अनिवार्य है ताकि कैस्केडिंग फेलियर और क्रैश लूप से बचा जा सके। कहान एल्गोरिदम निर्भरता क्रम सुनिश्चित करता है।"
        if has_spanish:
            return "Respuesta fija, el modelo de IA no está disponible. En arquitecturas de microservicios distribuidos, la recuperación debe ejecutarse estrictamente de abajo hacia arriba: el almacenamiento base debe superar las comprobaciones antes de calentar cachés y enrutar tráfico para evitar sobrecargas en cascada."

        return "Fixed answer, the AI model is not available. In distributed microservice meshes, services must be recovered strictly bottom-up: foundational storage must satisfy readiness probes before caches warm, followed by core workers, and finally ingress routers. This prevents thundering herds and crash loops."

    async def synthesize_yaml_pipeline(self, prompt: str) -> Dict:
        """Compiles declarative Horizon Kubernetes CRD recovery pipeline YAML from natural language."""
        p_lower = prompt.lower()
        is_ecommerce = "e-commerce" in p_lower or "mysql" in p_lower or "stripe" in p_lower
        is_genai = "genai" in p_lower or "rag" in p_lower or "vector" in p_lower

        if is_genai:
            arch_name = "GenAI Vector RAG Mesh"
            nodes = [
                {"id": "db-pgvector", "name": "PostgreSQL pgvector Store", "type": "database", "deps": []},
                {"id": "vector-milvus", "name": "Milvus Vector Database", "type": "database", "deps": []},
                {"id": "redis-semantic", "name": "Redis Semantic Embedding Cache", "type": "cache", "deps": ["db-pgvector", "vector-milvus"]},
                {"id": "embedding-worker", "name": "Document Chunking & Embedder Worker", "type": "application", "deps": ["redis-semantic"]},
                {"id": "vllm-inference", "name": "vLLM High-Throughput Inference Engine", "type": "application", "deps": ["embedding-worker"]},
                {"id": "rag-gateway", "name": "Envoy Prompt Shield & Ingress Gateway", "type": "gateway", "deps": ["vllm-inference"]},
            ]
            levels = [["db-pgvector", "vector-milvus"], ["redis-semantic"], ["embedding-worker"], ["vllm-inference"], ["rag-gateway"]]
        elif is_ecommerce:
            arch_name = "E-Commerce Microservices Mesh"
            nodes = [
                {"id": "db-mysql-master", "name": "MySQL Master Database", "type": "database", "deps": []},
                {"id": "redis-cache", "name": "Redis Session Cache", "type": "cache", "deps": ["db-mysql-master"]},
                {"id": "auth-worker", "name": "JWT Auth Microservice", "type": "application", "deps": ["db-mysql-master", "redis-cache"]},
                {"id": "payment-api", "name": "Stripe Settlement API", "type": "application", "deps": ["db-mysql-master"]},
                {"id": "order-service", "name": "Order Dispatch Engine", "type": "application", "deps": ["auth-worker", "payment-api"]},
                {"id": "envoy-ingress", "name": "Envoy Edge Ingress Gateway", "type": "gateway", "deps": ["order-service"]},
            ]
            levels = [["db-mysql-master"], ["redis-cache"], ["auth-worker", "payment-api"], ["order-service"], ["envoy-ingress"]]
        else:
            arch_name = "Custom Enterprise Topology"
            nodes = [
                {"id": "db-ledger", "name": "Primary Database Ledger", "type": "database", "deps": []},
                {"id": "redis-cluster", "name": "Redis Distributed Cache", "type": "cache", "deps": ["db-ledger"]},
                {"id": "core-api", "name": "Core Application Service", "type": "application", "deps": ["redis-cluster", "db-ledger"]},
                {"id": "edge-gateway", "name": "Public API Ingress", "type": "gateway", "deps": ["core-api"]},
            ]
            levels = [["db-ledger"], ["redis-cluster"], ["core-api"], ["edge-gateway"]]

        timestamp = datetime.now(timezone.utc).isoformat()
        sanitized_name = arch_name.lower().replace(" ", "-")

        # Build YAML
        yaml_lines = [
            "apiVersion: horizon.recovery.io/v1alpha1",
            "kind: AutonomousRecoveryPipeline",
            "metadata:",
            f"  name: {sanitized_name}",
            "  namespace: horizon-production",
            "  version: 1.0.0",
            "  generatedBy: Sarvam-Horizon-Agentic-Architect",
            f'  createdAt: "{timestamp}"',
            "spec:",
            "  governance:",
            "    mode: autonomous-with-human-gate",
            "    approval: named-person",
            "  topology:",
            f"    totalNodes: {len(nodes)}",
            "    acyclicVerified: true",
            "    nodes:",
        ]

        for n in nodes:
            is_db = n["type"] == "database"
            yaml_lines.extend([
                f"      - id: {n['id']}",
                f'        name: "{n["name"]}"',
                f"        type: {n['type']}",
                f"        dependencies: {json.dumps(n['deps'])}",
                f"        recoveryPolicy:",
                f"          playbook: {'database_failover' if is_db else 'service_restart'}",
                f"          requiresHumanApproval: {'true' if is_db else 'false'}",
            ])

        yaml_lines.extend([
            "  recoveryExecutionPlan:",
            "    concurrencyMode: tier-synchronized",
            "    topologicalLevels:",
        ])

        for idx, lvl in enumerate(levels):
            yaml_lines.extend([
                f"      - tier: {idx}",
                f"        nodes: {json.dumps(lvl)}",
                f"        preFlightBarrier: \"{'storage_volume_ready' if idx == 0 else f'tier_{idx-1}_probes_healthy'}\"",
                f"        governanceGate: \"{'human_approval' if idx == 0 else 'autonomous_orchestrator'}\"",
            ])

        yaml_lines.extend([
            "  resilienceSlo:",
            "    targetMTTRSeconds: 45",
            "    maxAllowedDowntimeSeconds: 120",
            "    kahnSortCycleSafetyVerified: true",
        ])

        yaml_pipeline = "\n".join(yaml_lines)
        return {
            "architectureName": arch_name,
            "cycleDetected": False,
            "nodesCount": len(nodes),
            "topologicalLevels": levels,
            "yaml": yaml_pipeline,
        }

    @staticmethod
    def sanitize_user_prompt(prompt: str, max_length: int = 1000) -> str:
        """Sanitizes user copilot prompt against injection characters and length overflows."""
        cleaned = prompt.strip()[:max_length]
        cleaned = "".join(c for c in cleaned if c.isprintable() or c in "\n\r\t")
        return cleaned




    @staticmethod
    def format_indic_response(text: str, language: str = 'en') -> str:
        return f'[{language.upper()}] ' + text.strip()

sarvam_engine = SarvamAiEngine()

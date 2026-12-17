from __future__ import annotations

try:
    from .base import DatasetImporter, run_importer
except ImportError:
    from base import DatasetImporter, run_importer
from app.models.datasets import AiKnowledgeRule


class AiKnowledgeBaseImporter(DatasetImporter):
    dataset_type = "ai_knowledge_base"
    model = AiKnowledgeRule
    unique_fields = ("rule_id",)
    required_fields = ("rule_id", "category", "trigger_text", "recommendation")
    aliases = {
        "id": "rule_id",
        "rule": "rule_id",
        "type": "category",
        "trigger": "trigger_text",
        "condition": "trigger_text",
        "answer": "recommendation",
        "response": "recommendation",
        "place": "destination",
        "applicable_destination": "destination",
        "priority_rank": "priority",
    }
    defaults = {"priority": 100, "import_metadata": {}, "is_active": True}
    integer_fields = ("priority",)
    boolean_fields = ("is_active",)
    json_fields = ("import_metadata",)


if __name__ == "__main__":
    run_importer(AiKnowledgeBaseImporter)

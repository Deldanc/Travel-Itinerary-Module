from __future__ import annotations

from app.models.datasets import (
    Activity,
    AiKnowledgeRule,
    Airport,
    Attraction,
    City,
    CostEngineConfig,
    Country,
    Destination,
    Driver,
    Guide,
    HotelRoomRate,
    ItineraryTemplate,
    Lake,
    MasterBooking,
    MasterCrmLead,
    MasterCustomerDocument,
    MasterInvoice,
    MasterOperation,
    MasterQuotation,
    MasterSupplier,
    Monastery,
    Package,
    Restaurant,
    Route,
    State,
    Vehicle,
)
from app.models.lead import Hotel


def get_importers():
    from scripts.imports.import_activities import ActivityImporter
    from scripts.imports.import_ai_knowledge_base import AiKnowledgeBaseImporter
    from scripts.imports.import_airports import AirportImporter
    from scripts.imports.import_attractions import AttractionImporter
    from scripts.imports.import_cities import CityImporter
    from scripts.imports.import_cost_engine_configs import CostEngineConfigImporter
    from scripts.imports.import_countries import CountryImporter
    from scripts.imports.import_crm_leads_master import MasterCrmLeadImporter
    from scripts.imports.import_customer_documents_master import MasterCustomerDocumentImporter
    from scripts.imports.import_destinations import DestinationImporter
    from scripts.imports.import_drivers import DriverImporter
    from scripts.imports.import_guides import GuideImporter
    from scripts.imports.import_hotel_room_rates import HotelRoomRateImporter
    from scripts.imports.import_hotels import HotelImporter
    from scripts.imports.import_invoices_master import MasterInvoiceImporter
    from scripts.imports.import_itinerary_templates import ItineraryTemplateImporter
    from scripts.imports.import_lakes import LakeImporter
    from scripts.imports.import_monasteries import MonasteryImporter
    from scripts.imports.import_operations_master import MasterOperationImporter
    from scripts.imports.import_packages import PackageImporter
    from scripts.imports.import_customer_bookings_master import MasterBookingImporter
    from scripts.imports.import_customer_quotations_master import MasterQuotationImporter
    from scripts.imports.import_restaurants import RestaurantImporter
    from scripts.imports.import_routes import RouteImporter
    from scripts.imports.import_states import StateImporter
    from scripts.imports.import_suppliers_master import MasterSupplierImporter
    from scripts.imports.import_vehicles import VehicleImporter

    return {
        "countries": CountryImporter,
        "states": StateImporter,
        "cities": CityImporter,
        "airports": AirportImporter,
        "destinations": DestinationImporter,
        "monasteries": MonasteryImporter,
        "lakes": LakeImporter,
        "hotels": HotelImporter,
        "hotel_room_rates": HotelRoomRateImporter,
        "vehicles": VehicleImporter,
        "drivers": DriverImporter,
        "restaurants": RestaurantImporter,
        "guides": GuideImporter,
        "activities": ActivityImporter,
        "attractions": AttractionImporter,
        "packages": PackageImporter,
        "itinerary_templates": ItineraryTemplateImporter,
        "routes": RouteImporter,
        "suppliers": MasterSupplierImporter,
        "crm_leads": MasterCrmLeadImporter,
        "customer_bookings": MasterBookingImporter,
        "customer_documents": MasterCustomerDocumentImporter,
        "customer_quotations": MasterQuotationImporter,
        "invoices": MasterInvoiceImporter,
        "operations": MasterOperationImporter,
        "ai_knowledge_base": AiKnowledgeBaseImporter,
        "cost_engine_configs": CostEngineConfigImporter,
    }


DATASET_MODELS = {
    "countries": Country,
    "states": State,
    "cities": City,
    "airports": Airport,
    "destinations": Destination,
    "monasteries": Monastery,
    "lakes": Lake,
    "hotels": Hotel,
    "hotel_room_rates": HotelRoomRate,
    "vehicles": Vehicle,
    "drivers": Driver,
    "restaurants": Restaurant,
    "guides": Guide,
    "activities": Activity,
    "attractions": Attraction,
    "packages": Package,
    "itinerary_templates": ItineraryTemplate,
    "routes": Route,
    "suppliers": MasterSupplier,
    "crm_leads": MasterCrmLead,
    "customer_bookings": MasterBooking,
    "customer_documents": MasterCustomerDocument,
    "customer_quotations": MasterQuotation,
    "invoices": MasterInvoice,
    "operations": MasterOperation,
    "ai_knowledge_base": AiKnowledgeRule,
    "cost_engine_configs": CostEngineConfig,
}


GLOBAL_DATASETS = {"countries", "states", "cities", "airports", "destinations", "monasteries", "lakes", "ai_knowledge_base"}

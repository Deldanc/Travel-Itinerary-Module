from sqlalchemy.orm import Session

from app.models.vehicle import VehicleCategory


def create_vehicle_category(db: Session, data):
    obj = VehicleCategory(**data.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


def get_vehicle_categories(db: Session):
    return db.query(VehicleCategory).all()
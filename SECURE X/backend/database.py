from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime, Boolean, Text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import datetime

SQLALCHEMY_DATABASE_URL = "sqlite:///./secure_x.db"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    category = Column(String, index=True) # e.g. "AUTH", "PERMISSION", "DATA_ACCESS"
    description = Column(String)
    ip_address = Column(String)
    status = Column(String) # "SUCCESS", "WARN", "BLOCKED"
    is_anomaly = Column(Boolean, default=False)

class UserBiometricProfile(Base):
    __tablename__ = "user_biometric_profiles"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    typing_baseline = Column(Text) # JSON string representation of flight times & dwell times
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class TransactionRecord(Base):
    __tablename__ = "transaction_records"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    amount = Column(Float)
    recipient = Column(String)
    risk_score = Column(Float)
    status = Column(String) # "COMPLETED", "STEP_UP_REQUIRED", "BLOCKED"
    hesitation_index = Column(Float)
    jitter_index = Column(Float)

def init_db():
    Base.metadata.create_all(bind=engine)

import json
import math
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import datetime

from database import init_db, SessionLocal, ActivityLog, UserBiometricProfile, TransactionRecord

# Helper functions for statistics (replacing numpy)
def mean(data: List[float]) -> float:
    if not data:
        return 0.0
    return sum(data) / len(data)

def std(data: List[float]) -> float:
    if not data or len(data) <= 1:
        return 0.0
    avg = mean(data)
    variance = sum((x - avg) ** 2 for x in data) / len(data)
    return math.sqrt(variance)

# Initialize DB on startup
init_db()

app = FastAPI(title="SECURE X Backend Engine", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Request Schemas
class LogCreate(BaseModel):
    category: str
    description: str
    ip_address: str = "127.0.0.1"
    status: str = "SUCCESS"
    is_anomaly: bool = False

class TypingBaselineCreate(BaseModel):
    username: str
    typing_baseline: Dict[str, float]

class TransactionCreate(BaseModel):
    amount: float
    recipient: str
    typing_events: Optional[List[Dict[str, Any]]] = None
    mouse_events: Optional[List[Dict[str, Any]]] = None

# Initialize default activity logs for visual wow factor
def seed_logs_if_empty():
    db = SessionLocal()
    if db.query(ActivityLog).count() == 0:
        logs = [
            ActivityLog(category="AUTH", description="User login successful via Simulated Multi-Layer Shield", status="SUCCESS", is_anomaly=False),
            ActivityLog(category="PERMISSION", description="Camera access requested by core browser component", status="SUCCESS", is_anomaly=False),
            ActivityLog(category="DATA_ACCESS", description="Suspicious mock third-party app 'SocialLeaker' requested Contacts sync", status="WARN", is_anomaly=True, ip_address="192.168.1.45"),
            ActivityLog(category="AUTH", description="Unrecognized device attempted passkey authentication", status="BLOCKED", is_anomaly=True, ip_address="84.23.119.2"),
        ]
        db.add_all(logs)
        db.commit()
    db.close()

seed_logs_if_empty()

@app.get("/api/activity-logs")
def get_activity_logs(db: Session = Depends(get_db)):
    logs = db.query(ActivityLog).order_by(ActivityLog.timestamp.desc()).limit(15).all()
    return logs

@app.post("/api/activity-logs")
def create_activity_log(log: LogCreate, db: Session = Depends(get_db)):
    db_log = ActivityLog(
        category=log.category,
        description=log.description,
        ip_address=log.ip_address,
        status=log.status,
        is_anomaly=log.is_anomaly
    )
    db.add(db_log)
    db.commit()
    db.refresh(db_log)
    return db_log

@app.post("/api/privacy-fix")
def run_privacy_fix(db: Session = Depends(get_db)):
    # Simulates automated fixing of open issues
    log1 = ActivityLog(
        category="PERMISSION",
        description="One-Click Privacy Fix: Rescinded all outstanding permissions for 'SocialLeaker'",
        status="SUCCESS",
        is_anomaly=False
    )
    log2 = ActivityLog(
        category="AUTH",
        description="One-Click Privacy Fix: Enabled biometric enforcement check on sensitive actions",
        status="SUCCESS",
        is_anomaly=False
    )
    db.add_all([log1, log2])
    db.commit()
    return {"message": "System hardened successfully. Vulnerabilities resolved."}

@app.post("/api/register-typing-baseline")
def register_typing_baseline(profile: TypingBaselineCreate, db: Session = Depends(get_db)):
    db_profile = db.query(UserBiometricProfile).filter(UserBiometricProfile.username == profile.username).first()
    if db_profile:
        db_profile.typing_baseline = json.dumps(profile.typing_baseline)
    else:
        db_profile = UserBiometricProfile(
            username=profile.username,
            typing_baseline=json.dumps(profile.typing_baseline)
        )
        db.add(db_profile)
    db.commit()
    return {"message": f"Biometric typing signature baseline registered for '{profile.username}'"}

@app.post("/api/verify-transaction")
def verify_transaction(tx: TransactionCreate, db: Session = Depends(get_db)):
    # Baseline checks
    risk_score = 0.0
    anomalies = []
    
    # 1. Check Amount
    if tx.amount > 5000:
        risk_score += 25
        anomalies.append("High amount transaction threshold exceeded.")
        
    # 2. Check typing metrics if available
    if tx.typing_events:
        dwell_times = []
        for event in tx.typing_events:
            if "keydown_time" in event and "keyup_time" in event:
                dwell_times.append(event["keyup_time"] - event["keydown_time"])
        if len(dwell_times) > 1:
            avg_dwell = mean(dwell_times)
            std_dwell = std(dwell_times)
            if std_dwell > 150: # highly irregular rhythm
                risk_score += 30
                anomalies.append(f"Highly irregular typing pattern (STD: {std_dwell:.1f}ms).")
            elif avg_dwell < 60: # impossibly fast typing (bot simulation)
                risk_score += 40
                anomalies.append("Typing rhythm matches automated key-injection bot signatures.")

    # 3. Check mouse event physics
    hesitation_score = 0.0
    jitter_score = 0.0
    if tx.mouse_events and len(tx.mouse_events) > 2:
        xs = [e.get('x', 0) for e in tx.mouse_events]
        ys = [e.get('y', 0) for e in tx.mouse_events]
        times = [e.get('t', 0) for e in tx.mouse_events]
        
        # Calculate velocities
        velocities = []
        for i in range(1, len(xs)):
            dt = times[i] - times[i-1]
            if dt > 0:
                dist = math.sqrt((xs[i]-xs[i-1])**2 + (ys[i]-ys[i-1])**2)
                velocities.append(dist / dt)
        
        if velocities:
            std_vel = std(velocities)
            jitter_score = min(100.0, std_vel * 30.0)
            
            # Check for hesitations (pauses during active mouse capture)
            pauses = 0
            for i in range(1, len(times)):
                dt = times[i] - times[i-1]
                if dt > 800 and dt < 3000: # paused between 0.8s and 3s
                    pauses += 1
            
            hesitation_score = min(100.0, pauses * 25.0)
            
            if jitter_score > 60:
                risk_score += 20
                anomalies.append("Erratic, high-stress mouse telemetry profile.")
            if hesitation_score > 50:
                risk_score += 15
                anomalies.append("Cognitive friction: High hesitation levels before submission.")

    risk_score = min(100.0, risk_score)
    status = "COMPLETED"
    if risk_score >= 70:
        status = "BLOCKED"
        anom_log = ActivityLog(
            category="AUTH",
            description=f"Transaction blocked due to cognitive fraud score {risk_score:.0f}%: {', '.join(anomalies)}",
            status="BLOCKED",
            is_anomaly=True
        )
        db.add(anom_log)
    elif risk_score >= 40:
        status = "STEP_UP_REQUIRED"
        anom_log = ActivityLog(
            category="AUTH",
            description=f"Step-up verification enforced for Transaction of ${tx.amount} to {tx.recipient} (Risk: {risk_score:.0f}%)",
            status="WARN",
            is_anomaly=True
        )
        db.add(anom_log)
    else:
        tx_log = ActivityLog(
            category="DATA_ACCESS",
            description=f"Transaction authorized: ${tx.amount} to {tx.recipient} (Risk: {risk_score:.0f}%)",
            status="SUCCESS",
            is_anomaly=False
        )
        db.add(tx_log)
        
    tx_record = TransactionRecord(
        amount=tx.amount,
        recipient=tx.recipient,
        risk_score=risk_score,
        status=status,
        hesitation_index=hesitation_score,
        jitter_index=jitter_score
    )
    db.add(tx_record)
    db.commit()
    db.refresh(tx_record)

    return {
        "status": status,
        "risk_score": risk_score,
        "anomalies": anomalies,
        "transaction_id": tx_record.id
    }

@app.get("/api/transactions")
def get_transactions(db: Session = Depends(get_db)):
    return db.query(TransactionRecord).order_by(TransactionRecord.timestamp.desc()).limit(10).all()

@app.post("/api/clear-db")
def clear_db(db: Session = Depends(get_db)):
    db.query(ActivityLog).delete()
    db.query(TransactionRecord).delete()
    db.query(UserBiometricProfile).delete()
    db.commit()
    seed_logs_if_empty()
    return {"message": "Database reset completed."}

# Real-Time Telemetry WebSocket Handler
@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    await websocket.accept()
    
    # Store dynamic sliding windows for this session
    mouse_buffer = [] # list of (x, y, timestamp)
    keyboard_buffer = [] # list of (keydown_time, keyup_time)
    
    try:
        while True:
            data = await websocket.receive_text()
            packet = json.loads(data)
            
            # Message Types: 'mouse_move', 'key_event', 'scroll', 'gyro_simulate'
            msg_type = packet.get("type")
            payload = packet.get("payload", {})
            
            risk_details = []
            
            if msg_type == "mouse_move":
                x = payload.get("x", 0)
                y = payload.get("y", 0)
                t = payload.get("t", datetime.datetime.utcnow().timestamp() * 1000)
                mouse_buffer.append((x, y, t))
                
                # Keep sliding window of last 50 points
                if len(mouse_buffer) > 50:
                    mouse_buffer.pop(0)
                    
            elif msg_type == "key_event":
                kd = payload.get("kd", 0)
                ku = payload.get("ku", 0)
                if kd > 0 and ku > 0:
                    keyboard_buffer.append((kd, ku))
                if len(keyboard_buffer) > 20:
                    keyboard_buffer.pop(0)
            
            # Compute real-time biometrics
            jitter_score = 0.0
            if len(mouse_buffer) > 5:
                vels = []
                angles = []
                for i in range(1, len(mouse_buffer)):
                    dx = mouse_buffer[i][0] - mouse_buffer[i-1][0]
                    dy = mouse_buffer[i][1] - mouse_buffer[i-1][1]
                    dt = mouse_buffer[i][2] - mouse_buffer[i-1][2]
                    
                    if dt > 0:
                        dist = math.sqrt(dx**2 + dy**2)
                        vels.append(dist / dt)
                        angles.append(math.atan2(dy, dx))
                
                if len(vels) > 2:
                    std_vel = std(vels)
                    jitter_score = min(100.0, std_vel * 35.0)
                    
                    angle_changes = []
                    for i in range(1, len(angles)):
                        da = abs(angles[i] - angles[i-1])
                        if da > math.pi:
                            da = 2 * math.pi - da
                        angle_changes.append(da)
                    
                    if angle_changes:
                        avg_da = mean(angle_changes)
                        if avg_da > 0.8:
                            jitter_score = min(100.0, jitter_score + (avg_da * 30.0))
            
            # 2. Hesitation Score
            hesitation_score = 0.0
            if len(mouse_buffer) > 3:
                pauses = 0
                for i in range(1, len(mouse_buffer)):
                    dt = mouse_buffer[i][2] - mouse_buffer[i-1][2]
                    if dt > 700 and dt < 3000: # pause between 0.7s and 3s
                        pauses += 1
                hesitation_score = min(100.0, float(pauses * 20.0))
            
            # 3. Typing Anomaly
            typing_anomaly_score = 0.0
            if len(keyboard_buffer) > 2:
                dwells = [ku - kd for kd, ku in keyboard_buffer]
                avg_dwell = mean(dwells)
                std_dwell = std(dwells)
                
                if std_dwell > 140:
                    typing_anomaly_score = min(100.0, float(std_dwell * 0.5))
                elif avg_dwell < 50: # inhumanly fast
                    typing_anomaly_score = 80.0
            
            # 4. Integrate overall Risk Score
            combined_risk = (jitter_score * 0.40) + (hesitation_score * 0.25) + (typing_anomaly_score * 0.35)
            
            # Add dynamic flags
            anomaly_detected = False
            if combined_risk > 65:
                anomaly_detected = True
                risk_details.append("Critical behavioral biometrics deviation detected.")
            elif jitter_score > 70:
                anomaly_detected = True
                risk_details.append("Erratic pointer movement indicates physical tremor or bot emulation.")
            elif hesitation_score > 75:
                anomaly_detected = True
                risk_details.append("Excessive navigation pauses suggest high Cognitive Friction / phishing confusion.")
            
            # Stream back analysis
            await websocket.send_text(json.dumps({
                "risk_score": round(combined_risk, 1),
                "hesitation_index": round(hesitation_score, 1),
                "jitter_index": round(jitter_score, 1),
                "typing_index": round(typing_anomaly_score, 1),
                "anomaly_detected": anomaly_detected,
                "details": risk_details,
                "timestamp": datetime.datetime.utcnow().isoformat()
            }))
            
    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"WS error: {e}")

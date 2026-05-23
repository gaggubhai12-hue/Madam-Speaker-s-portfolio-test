"use client";

import React, { useRef, useState, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Line, Stars, Text } from "@react-three/drei";
import * as THREE from "three";

interface NodeProps {
  position: [number, number, number];
  color: string;
  label: string;
  isActive: boolean;
  onClick: () => void;
  scale?: number;
}

// 3D Interactive Cybersecurity Node Component
function CyberNode({ position, color, label, isActive, onClick, scale = 1 }: NodeProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  // Smooth pulse and rotation animations
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.01;
      meshRef.current.rotation.x += 0.005;
      
      const time = state.clock.getElapsedTime();
      const pulse = 1 + Math.sin(time * 3) * 0.05;
      
      const targetScale = (isActive ? 1.4 : hovered ? 1.25 : 1) * scale * pulse;
      meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);
    }
  });

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onClick={onClick}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        {label === "CORE ENGINE" ? (
          <sphereGeometry args={[0.7, 32, 32]} />
        ) : label === "PRIVACY CONTROL" ? (
          <boxGeometry args={[0.6, 0.6, 0.6]} />
        ) : label === "MULTI-AUTHENTICATOR" ? (
          <torusGeometry args={[0.35, 0.12, 16, 32]} />
        ) : label === "BEHAVIORAL TELEMETRY" ? (
          <octahedronGeometry args={[0.45]} />
        ) : (
          <icosahedronGeometry args={[0.45]} />
        )}
        <meshStandardMaterial
          color={isActive || hovered ? color : "#3b82f6"}
          emissive={color}
          emissiveIntensity={isActive ? 1.5 : hovered ? 1.0 : 0.25}
          wireframe={label !== "CORE ENGINE"}
          roughness={0.1}
          metalness={0.9}
        />
      </mesh>
      
      {/* 3D Label */}
      <Text
        position={[0, 0.9, 0]}
        fontSize={0.2}
        color={isActive || hovered ? color : "#ffffff"}
        anchorX="center"
        anchorY="middle"
        font="https://fonts.gstatic.com/s/outfit/v11/q3uZ5tQc90n-Wp0.woff"
      >
        {label}
      </Text>
    </group>
  );
}

// Particle field reacting to risk scoring
function TelemetryParticles({ riskScore = 0 }) {
  const pointsRef = useRef<THREE.Points>(null);
  const particleCount = 200;
  
  const [positions] = useState(() => {
    const pos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i++) {
      pos[i] = (Math.random() - 0.5) * 15;
    }
    return pos;
  });

  useFrame((state) => {
    if (pointsRef.current) {
      const time = state.clock.getElapsedTime();
      const geom = pointsRef.current.geometry;
      const att = geom.attributes.position;
      
      const speed = 0.02 + (riskScore / 100) * 0.15; // fast motion when risk is high
      const jitter = (riskScore / 100) * 0.05; // chaotic vibration when risk is high
      
      for (let i = 0; i < particleCount; i++) {
        const i3 = i * 3;
        // Float downward/inward
        att.setY(i, att.getY(i) - speed);
        
        // Jitter
        if (riskScore > 30) {
          att.setX(i, att.getX(i) + (Math.random() - 0.5) * jitter);
          att.setZ(i, att.getZ(i) + (Math.random() - 0.5) * jitter);
        }
        
        // Reset particles that float away
        if (att.getY(i) < -7) {
          att.setY(i, 7);
          att.setX(i, (Math.random() - 0.5) * 15);
          att.setZ(i, (Math.random() - 0.5) * 15);
        }
      }
      att.needsUpdate = true;
      pointsRef.current.rotation.y += 0.002;
    }
  });

  // Calculate particle color based on risk
  const color = riskScore > 70 ? "#ef4444" : riskScore > 40 ? "#eab308" : "#06b6d4";

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={0.12}
        sizeAttenuation
        transparent
        opacity={0.7}
      />
    </points>
  );
}

// 3D Security Shield Dome that reacts to privacy fixes
function SecurityShield({ isFixing = false, activePermissions = 4 }) {
  const shieldRef = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (shieldRef.current) {
      shieldRef.current.rotation.y -= 0.004;
      const time = state.clock.getElapsedTime();
      
      if (isFixing) {
        // Expand shield pulse
        const scale = 3.2 + Math.sin(time * 10) * 0.1;
        shieldRef.current.scale.set(scale, scale, scale);
      } else {
        // Normal scale based on granted administrative permissions
        const scale = 2.5 + (activePermissions / 4) * 0.5;
        shieldRef.current.scale.lerp(new THREE.Vector3(scale, scale, scale), 0.05);
      }
    }
  });

  // Shield color gets healthier (brighter emerald green) as permissions/fixes harden
  const shieldColor = isFixing ? "#10b981" : activePermissions === 4 ? "#059669" : activePermissions >= 2 ? "#3b82f6" : "#f59e0b";
  const opacity = isFixing ? 0.45 : 0.15 + (activePermissions / 4) * 0.1;

  return (
    <mesh ref={shieldRef}>
      <sphereGeometry args={[1, 16, 16]} />
      <meshStandardMaterial
        color={shieldColor}
        wireframe
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// Fluid camera panning controller
function CameraController({ activeTab }: { activeTab: string }) {
  const { camera } = useThree();
  
  useFrame(() => {
    // Zoom & pan the camera smoothly to focus on specific zones depending on active view
    let targetPos = new THREE.Vector3(0, 0, 8);
    let targetLook = new THREE.Vector3(0, 0, 0);

    if (activeTab === "privacy") {
      targetPos.set(-3.5, 1.5, 5);
      targetLook.set(-2, 0.5, 0);
    } else if (activeTab === "auth") {
      targetPos.set(3.5, 1.5, 5);
      targetLook.set(2, 0.5, 0);
    } else if (activeTab === "biometrics") {
      targetPos.set(0, -3.0, 5);
      targetLook.set(0, -1.5, 0);
    } else if (activeTab === "risk_stream") {
      targetPos.set(0, 3.0, 5.5);
      targetLook.set(0, 1.5, 0);
    }

    camera.position.lerp(targetPos, 0.08);
    // Smoothly interpolate where the camera looks
    const currentLook = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
    currentLook.lerp(targetLook, 0.08);
    camera.lookAt(targetLook);
  });

  return null;
}

interface CyberSceneProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  permissions: { camera: boolean; mic: boolean; location: boolean; contacts: boolean };
  riskScore: number;
  isFixing: boolean;
}

export default function CyberScene({
  activeTab,
  setActiveTab,
  permissions,
  riskScore,
  isFixing,
}: CyberSceneProps) {
  // Count active permissions
  const activePermsCount = Object.values(permissions).filter(Boolean).length;

  // Nodes position coordinate structure
  const corePos: [number, number, number] = [0, 0, 0];
  const privacyPos: [number, number, number] = [-3, 1, 0];
  const authPos: [number, number, number] = [3, 1, 0];
  const telemetryPos: [number, number, number] = [-2, -2, -1];
  const riskPos: [number, number, number] = [2, -2, -1];

  return (
    <div className="w-full h-full absolute inset-0 z-0">
      <Canvas camera={{ position: [0, 0, 8], fov: 60 }}>
        <ambientLight intensity={0.4} />
        <pointLight position={[10, 10, 10]} intensity={1.5} color="#06b6d4" />
        <pointLight position={[-10, -10, -10]} intensity={1.0} color="#a855f7" />
        
        {/* Central Neural Shield Dome */}
        <SecurityShield isFixing={isFixing} activePermissions={activePermsCount} />
        
        {/* Constellation Nodes */}
        <CyberNode
          position={corePos}
          color="#06b6d4"
          label="CORE ENGINE"
          isActive={activeTab === "hub"}
          onClick={() => setActiveTab("hub")}
          scale={1.2}
        />
        <CyberNode
          position={privacyPos}
          color="#a855f7"
          label="PRIVACY CONTROL"
          isActive={activeTab === "privacy"}
          onClick={() => setActiveTab("privacy")}
        />
        <CyberNode
          position={authPos}
          color="#10b981"
          label="MULTI-AUTHENTICATOR"
          isActive={activeTab === "auth"}
          onClick={() => setActiveTab("auth")}
        />
        <CyberNode
          position={telemetryPos}
          color="#f97316"
          label="BEHAVIORAL TELEMETRY"
          isActive={activeTab === "biometrics"}
          onClick={() => setActiveTab("biometrics")}
        />
        <CyberNode
          position={riskPos}
          color="#ef4444"
          label="LIVE RISK INTERCEPT"
          isActive={activeTab === "risk_stream"}
          onClick={() => setActiveTab("risk_stream")}
        />
        
        {/* Connecting Data Stream Cables */}
        <Line points={[corePos, privacyPos]} color="#a855f7" lineWidth={1.5} opacity={0.6} transparent />
        <Line points={[corePos, authPos]} color="#10b981" lineWidth={1.5} opacity={0.6} transparent />
        <Line points={[corePos, telemetryPos]} color="#f97316" lineWidth={1.5} opacity={0.6} transparent />
        <Line points={[corePos, riskPos]} color="#ef4444" lineWidth={1.5} opacity={0.6} transparent />
        
        {/* Telemetry Particles */}
        <TelemetryParticles riskScore={riskScore} />
        
        {/* Sci-fi stars background */}
        <Stars radius={100} depth={50} count={1000} factor={4} saturation={0.5} fade speed={1.5} />
        
        {/* Smooth camera transitions */}
        <CameraController activeTab={activeTab} />
        
        <OrbitControls
          enableZoom={true}
          enablePan={false}
          maxDistance={12}
          minDistance={3}
          maxPolarAngle={Math.PI / 1.5}
          minPolarAngle={Math.PI / 3}
        />
      </Canvas>
    </div>
  );
}

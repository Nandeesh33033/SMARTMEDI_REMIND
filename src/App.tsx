// src/App.tsx
import React, { useState, useEffect, useCallback, useRef } from "react";
import { Medicine, Log, View, RegisteredUser } from "./types";
import { initialMedicines, initialLogs, translations } from "./constants";
import CaretakerView from "./components/CaretakerView";
import PatientView from "./components/PatientView";
import ReminderModal from "./components/ReminderModal";
import Header from "./components/Header";
import LandingScreen from "./components/LandingScreen";
import RegisterScreen from "./components/RegisterScreen";
import LoginChoiceScreen from "./components/LoginChoiceScreen";
import CaretakerLoginScreen from "./components/CaretakerLoginScreen";
import PatientLoginScreen from "./components/PatientLoginScreen";

import * as api from "./api";

// --- CONFIGURATION ---
const SIMULATION_MODE = false; // keep true during early testing

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<RegisteredUser | null>(() => {
    const saved = sessionStorage.getItem("currentUser_sm");
    return saved ? JSON.parse(saved) : null;
  });

  const [currentView, setCurrentView] = useState<View>(() => {
    const saved = sessionStorage.getItem("currentView_sm");
    return saved ? (saved as View) : View.Landing;
  });

  const [allMedicines, setAllMedicines] = useState<Medicine[]>(initialMedicines);
  const [allLogs, setAllLogs] = useState<Log[]>(initialLogs);
  const [allUsers, setAllUsers] = useState<RegisteredUser[]>([]);
  const [activeReminder, setActiveReminder] = useState<Medicine | null>(null);

  const [lastSmsTime, setLastSmsTime] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem("lastSmsTime_v6");
    return saved ? JSON.parse(saved) : {};
  });

  const timeoutLock = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (currentUser) sessionStorage.setItem("currentUser_sm", JSON.stringify(currentUser));
    else sessionStorage.removeItem("currentUser_sm");
  }, [currentUser]);

  useEffect(() => {
    sessionStorage.setItem("currentView_sm", currentView);
  }, [currentView]);

  const loadServerData = useCallback(async () => {
    try {
      if (!api.isLoggedIn()) return;
      const meds = await api.fetchMedicines();
      const logs = await api.fetchLogs();
      const fixedLogs = logs.map((l: any) => ({ ...l, timestamp: new Date(l.timestamp) }));
      setAllMedicines(meds);
      setAllLogs(fixedLogs);
    } catch (err) {
      console.error("Failed to load server data", err);
    }
  }, []);

  useEffect(() => {
    loadServerData();
  }, [currentUser, loadServerData]);

  const isLoggedIn = !!currentUser;

  const userMedicines = currentUser ? allMedicines.filter(m => (m.user || m.caretakerId) === (currentUser.caretakerPhone || currentUser.caretakerPhone)) : [];
  const userLogs = currentUser ? allLogs.filter(l => (l.user || l.caretakerId) === (currentUser.caretakerPhone || currentUser.caretakerPhone)) : [];

  const handleRegister = async (cPhone: string, pPhone: string, password: string, faceImage: string, faceDescriptor: number[]) => {
    try {
      await api.registerUser(cPhone, password, `caretaker-${cPhone}`);
      const newUser: RegisteredUser = {
        caretakerPhone: cPhone,
        patientPhone: pPhone,
        password: password,
        faceImage,
        faceDescriptor
      };
      setAllUsers(prev => [...prev, newUser]);
      alert("Registration successful. Please login.");
      setCurrentView(View.Landing);
    } catch (err: any) {
      alert("Registration failed: " + (err?.response?.data?.error || err?.message || err));
    }
  };

  const handleCaretakerLogin = async (phone: string, password: string) => {
    try {
      const res = await api.loginUser(phone, password);
      const user: RegisteredUser = {
        caretakerPhone: res.user.phone,
        patientPhone: res.user.phone,
        password
      };
      setCurrentUser(user);
      await loadServerData();
      setCurrentView(View.Caretaker);
    } catch (err: any) {
      alert("Login failed: " + (err?.response?.data?.error || err?.message || err));
    }
  };

  const handlePatientLogin = async (matchedUserPhone: string) => {
    const matched = allUsers.find(u => u.patientPhone === matchedUserPhone);
    if (!matched) {
      alert("Patient not found on this device. Use caretaker to register first.");
      return;
    }
    setCurrentUser(matched);
    setCurrentView(View.Patient);
  };

  const handleLogout = () => {
    api.logoutClient();
    setCurrentUser(null);
    setCurrentView(View.Landing);
  };

  const addMedicine = async (med: Omit<Medicine, "id" | "caretakerId" | "user">) => {
    try {
      if (!currentUser) throw new Error("Not logged in");
      const payload = {
        name: med.name,
        dosage: med.dosage,
        pills: med.pills,
        schedule: med.schedule,
        imageUrl: (med as any).image || ""
      };
      const saved = await api.createMedicine(payload);
      setAllMedicines(prev => [...prev, saved].sort((a,b) => a.schedule.time.localeCompare(b.schedule.time)));
    } catch (err) {
      console.error("Add medicine failed", err);
      alert("Failed to add medicine: " + err);
    }
  };

  const addLog = async (medicineId: string, status: "taken" | "missed", ownerId?: string) => {
    try {
      if (!api.isLoggedIn()) {
        const newLog: Log = {
          id: Date.now().toString(),
          medicineId,
          caretakerId: ownerId || currentUser?.caretakerPhone || "",
          timestamp: new Date(),
          status
        };
        setAllLogs(prev => [...prev, newLog]);
        setActiveReminder(null);
        return;
      }

      const resp = await api.createLog(medicineId, status);
      const normalized = { ...resp, timestamp: new Date(resp.timestamp) };
      setAllLogs(prev => [...prev, normalized]);
      setActiveReminder(null);
    } catch (err) {
      console.error("Add log failed", err);
      alert("Failed to save log: " + err);
    }
  };

  const sendSmsViaApi = async (phone: string, message: string, imageUrl?: string) => {
    if (SIMULATION_MODE) {
      console.log("[SIM] Would send", phone, message);
      return { success: true };
    }

    try {
      const result = await api.notifyServer(phone, message, imageUrl);
      return { success: true };
    } catch (err: any) {
      console.error("Notify failed", err);
      return { success: false, error: err?.response?.data || err?.message || String(err) };
    }
  };

  const handleReminderTimeout = useCallback(async () => {
    if (!activeReminder) return;
    const now = new Date();
    const dateKey = now.toDateString();
    const smsKey = `${activeReminder.id}_missed_${dateKey}`;

    if (timeoutLock.current.has(smsKey)) return;
    if (lastSmsTime[smsKey]) {
      addLog(activeReminder.id, "missed", activeReminder.caretakerId);
      return;
    }

    timeoutLock.current.add(smsKey);
    setLastSmsTime(prev => ({ ...prev, [smsKey]: Date.now() }));

    const caretakerPhone = activeReminder.caretakerId || (currentUser && currentUser.caretakerPhone) || "";
    if (caretakerPhone) {
      const messageContent = `⚠️ MISSED DOSE: ${activeReminder.name} scheduled at ${activeReminder.schedule.time}`;
      await sendSmsViaApi(caretakerPhone, messageContent, (activeReminder as any).image);
    }

    addLog(activeReminder.id, "missed", activeReminder.caretakerId);
  }, [activeReminder, lastSmsTime, currentUser]);

  const checkReminders = useCallback(() => {
    const now = new Date();
    const day = now.toLocaleDateString("en-US", { weekday: "long" });
    const currentTimeStr = now.toTimeString().substring(0,5);
    const currentMinutes = now.getHours()*60 + now.getMinutes();

    for (const med of allMedicines) {
      if (!med.schedule?.day?.includes(day)) continue;
      const [h,m] = med.schedule.time.split(":").map(Number);
      const schedMinutes = h*60 + m;
      const diff = currentMinutes - schedMinutes;

      if (diff >= 0 && diff <= 30) {
        const taken = allLogs.some(l => l.medicineId === med.id && l.timestamp.toDateString() === now.toDateString() && l.status === "taken");
        const missed = allLogs.some(l => l.medicineId === med.id && l.timestamp.toDateString() === now.toDateString() && l.status === "missed");
        if (!taken && !missed) {
          if (currentUser && currentView === View.Patient && currentUser.caretakerPhone === med.caretakerId) {
            if (!activeReminder) setActiveReminder(med);
          }
          if (med.schedule.time === currentTimeStr) {
            (async () => {
              const patientPhone = (allUsers.find(u => u.caretakerPhone === med.caretakerId)?.patientPhone) || "";
              if (patientPhone) {
                const content = `🔔 Reminder: ${med.name} now.`;
                await sendSmsViaApi(patientPhone, content, (med as any).image);
              }
            })();
          }
        }
      }
    }
  }, [allMedicines, allLogs, activeReminder, allUsers, currentUser, currentView]);

  useEffect(() => {
    if (allMedicines.length > 0) {
      const id = setInterval(checkReminders, 1000);
      return () => clearInterval(id);
    }
  }, [checkReminders, allMedicines]);

  const renderActiveReminder = () => {
    if (!activeReminder) return null;
    const now = new Date();
    const [schedH, schedM] = activeReminder.schedule.time.split(":").map(Number);
    const scheduledStartTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), schedH, schedM, 0).getTime();
    return (
      <ReminderModal
        medicine={activeReminder}
        onTaken={() => addLog(activeReminder.id, "taken", activeReminder.caretakerId)}
        onTimeout={handleReminderTimeout}
        startTime={scheduledStartTime}
      />
    );
  };

  const handleResetData = () => {
    if (confirm("Delete all local data? This will not remove server data.")) {
      localStorage.removeItem("lastSmsTime_v6");
      setAllMedicines([]);
      setAllLogs([]);
      setAllUsers([]);
      setActiveReminder(null);
    }
  };

  const handleExportData = () => {
    const data = { users: allUsers, medicines: allMedicines, logs: allLogs };
    navigator.clipboard.writeText(JSON.stringify(data)).then(() => alert("Copied to clipboard"));
  };

  if (!isLoggedIn) {
    return (
      <div className="flex flex-col min-h-screen bg-gray-50">
        {renderActiveReminder()}
        {(() => {
          switch (currentView) {
            case View.Landing:
              return <LandingScreen
                onRegisterClick={() => setCurrentView(View.Register)}
                onCaretakerLoginClick={() => setCurrentView(View.LoginCaretaker)}
                onPatientLoginClick={() => setCurrentView(View.LoginPatient)}
              />;
            case View.Register:
              return <RegisterScreen onRegister={handleRegister} onBack={() => setCurrentView(View.Landing)} />;
            case View.LoginChoice:
              return <LoginChoiceScreen onCaretakerSelect={() => setCurrentView(View.LoginCaretaker)} onPatientSelect={() => setCurrentView(View.LoginPatient)} onBack={() => setCurrentView(View.Landing)} />;
            case View.LoginCaretaker:
              return <CaretakerLoginScreen onLogin={handleCaretakerLogin} onBack={() => setCurrentView(View.Landing)} />;
            case View.LoginPatient:
              return <PatientLoginScreen onSuccess={handlePatientLogin} onBack={() => setCurrentView(View.Landing)} registeredUsers={allUsers} />;
            default:
              return <LandingScreen onRegisterClick={() => setCurrentView(View.Register)} onCaretakerLoginClick={() => setCurrentView(View.LoginCaretaker)} onPatientLoginClick={() => setCurrentView(View.LoginPatient)} />;
          }
        })()}
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onLogout={handleLogout} currentUser={currentUser} currentView={currentView} />
      <main className="flex-grow container mx-auto p-4 md:p-8">
        {currentView === View.Caretaker ? (
          <CaretakerView medicines={userMedicines} addMedicine={addMedicine} logs={userLogs} />
        ) : (
          <PatientView medicines={userMedicines} logs={userLogs} />
        )}
      </main>
      {renderActiveReminder()}
    </div>
  );
};

export default App;

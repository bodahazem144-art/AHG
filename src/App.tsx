import React, { useEffect, useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppsScreen, ContactsScreen } from './components/AppsAndContactsScreens';
import { CommandsScreen, FavoritesScreen } from './components/CommandsAndFavoritesScreens';
import { DashboardScreen } from './components/DashboardScreen';
import { Digital3DIcon } from './components/Digital3DIcons';
import { DynamicIslandBar } from './components/DynamicIslandBar';
import { GlassySidebar } from './components/GlassySidebar';
import {
  HistoryScreen,
  PermissionsScreen,
  SecurityScreen,
} from './components/HistoryPermissionsSecurityScreens';
import { SettingsScreen } from './components/SettingsAndAboutScreens';
import { SplashScreen, WelcomeScreen } from './components/SplashWelcomeScreens';
import { VoiceAssistantScreen } from './components/VoiceAssistantScreen';
import { executeVoiceCommand } from './engine/commandExecutor';
import { NAV_ITEMS, t } from './engine/i18n';
import {
  createInitialPersistedState,
  loadPersistedState,
  parseImportedBundle,
  PersistedAppState,
  savePersistedState,
} from './engine/storage';
import {
  AssistantContext,
  AssistantSettings,
  CustomCommand,
  PermissionId,
  ScreenId,
} from './engine/types';


export default function App() {
  const [state, setState] = useState<PersistedAppState>(() => loadPersistedState());
  const [activeScreen, setActiveScreen] = useState<ScreenId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'assistant';
    }
    const loaded = loadPersistedState();
    return loaded.onboardingComplete ? 'assistant' : 'splash';
  });

  const [context, setContext] = useState<AssistantContext>({
    lastAppOpened: null,
    lastContactMentioned: null,
    pendingConfirmation: null,
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const lang = state.settings.language;

  // Keep document lang & RTL/LTR direction synchronized
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Persist locally on every state update
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  const speakFeedback = (text: string) => {
    if (!state.settings.ttsEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = state.settings.speechDialect || (lang === 'ar' ? 'ar-EG' : 'en-US');
      utterance.rate = Math.min(1.5, Math.max(0.75, state.settings.speechRate || 1.0));
      utterance.pitch =
        state.settings.voicePersona === 'friendly'
          ? 1.08
          : state.settings.voicePersona === 'concise'
            ? 1.02
            : 0.94;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore browser TTS unavailability in headless environments
    }
  };

  const handleExecuteCommand = (rawText: string, triggeredByMic = false) => {
    const outcome = executeVoiceCommand(
      rawText,
      state.deviceState,
      context,
      state.apps,
      state.contacts,
      state.customCommands,
      state.permissions,
      state.settings,
      new Date(),
      triggeredByMic,
    );

    setContext(outcome.nextContext);

    setState((prev) => ({
      ...prev,
      deviceState: outcome.nextDeviceState,
      history: prev.settings.saveCommandHistory
        ? [outcome.logEntry, ...prev.history].slice(0, 100)
        : prev.history,
      securityLog:
        outcome.securityEvents.length > 0
          ? [...outcome.securityEvents, ...prev.securityLog].slice(0, 100)
          : prev.securityLog,
      favorites: prev.favorites.map((f) =>
        f.phrase === rawText ? { ...f, usageCount: f.usageCount + 1 } : f,
      ),
      settings: outcome.emergencyStopped
        ? { ...prev.settings, continuousListening: false }
        : prev.settings,
    }));

    speakFeedback(lang === 'ar' ? outcome.spokenResponseAr : outcome.spokenResponseEn);
  };

  const handleEmergencyStop = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    setContext((prev) => ({ ...prev, pendingConfirmation: null }));
    setState((prev) => ({
      ...prev,
      deviceState: { ...prev.deviceState, audioRecording: false },
      settings: { ...prev.settings, continuousListening: false },
      securityLog: [
        {
          id: `sec_emerg_${Date.now()}`,
          timestamp: new Date().toISOString(),
          severity: 'warning' as const,
          eventAr: 'تم الضغط على زر إيقاف الطوارئ وإيقاف الميكروفون والنطق فوراً',
          eventEn: 'Emergency Stop pressed: halted microphone, speech output, and pending actions',
          detail: 'Manual emergency stop button',
        },
        ...prev.securityLog,
      ].slice(0, 100),
    }));
  };

  const handleTogglePermission = (id: PermissionId) => {
    setState((prev) => {
      const updated = prev.permissions.map((p) =>
        p.id === id ? { ...p, granted: !p.granted } : p,
      );
      const target = updated.find((p) => p.id === id)!;
      return {
        ...prev,
        permissions: updated,
        securityLog: [
          {
            id: `sec_perm_${Date.now()}`,
            timestamp: new Date().toISOString(),
            severity: target.granted ? ('info' as const) : ('warning' as const),
            eventAr: `${target.granted ? 'منح' : 'سحب'} صلاحية ${target.nameAr}`,
            eventEn: `${target.granted ? 'Granted' : 'Revoked'} permission ${target.nameEn}`,
            detail: target.androidManifestName,
          },
          ...prev.securityLog,
        ].slice(0, 100),
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<AssistantSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const micGranted = useMemo(
    () => state.permissions.find((p) => p.id === 'microphone')?.granted ?? false,
    [state.permissions],
  );

  const contactsGranted = useMemo(
    () => state.permissions.find((p) => p.id === 'contacts')?.granted ?? false,
    [state.permissions],
  );

  if (activeScreen === 'splash') {
    return (
      <SplashScreen
        lang={lang}
        onContinue={() => setActiveScreen('welcome')}
        onSkipToAssistant={() => {
          setState((prev) => ({ ...prev, onboardingComplete: true }));
          setActiveScreen('assistant');
        }}
      />
    );
  }

  if (activeScreen === 'welcome') {
    return (
      <WelcomeScreen
        lang={lang}
        onStartAssistant={() => {
          setState((prev) => ({ ...prev, onboardingComplete: true }));
          setActiveScreen('assistant');
        }}
        onReviewPermissions={() => {
          setState((prev) => ({ ...prev, onboardingComplete: true }));
          setActiveScreen('permissions');
        }}
        onToggleLanguage={() =>
          handleUpdateSettings({ language: lang === 'ar' ? 'en' : 'ar' })
        }
      />
    );
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === activeScreen);

  return (
    <div className="min-h-screen bg-transparent text-[#F5F4F8] flex flex-col lg:flex-row">
      {/* Desktop Expandable 3D Glassy Sidebar */}
      <GlassySidebar
        lang={lang}
        activeScreen={activeScreen}
        onSelectScreen={setActiveScreen}
        onEmergencyStop={handleEmergencyStop}
        micLocked={state.settings.micKillSwitch}
        isListening={isListening}
        historyCount={state.history.length}
        favoritesCount={state.favorites.length}
        securityAlertsCount={
          state.securityLog.filter((item) => item.severity !== 'info').length
        }
      />

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#08080C]/90 backdrop-blur-md border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label={t(lang, 'فتح القائمة', 'Open menu')}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#E4E1F0] hover:bg-white/5 cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="text-sm font-bold text-white whitespace-nowrap shrink-0 lg:hidden">
              AHG VOICE
            </span>
            <h1 className="hidden lg:block text-sm font-semibold text-[#E4E1F0] truncate">
              {currentNav ? t(lang, currentNav.labelAr, currentNav.labelEn) : 'AHG VOICE CONTROL'}
            </h1>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-[#A9A5BD]">
            <button
              type="button"
              onClick={() => setActiveScreen('assistant')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(lang, 'المساعد', 'Assistant')}
            </button>
            <button
              type="button"
              onClick={() => setActiveScreen('commands')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(lang, 'الأوامر', 'Commands')}
            </button>
            <button
              type="button"
              onClick={() => setActiveScreen('permissions')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(lang, 'الصلاحيات', 'Permissions')}
            </button>
            <button
              type="button"
              onClick={() => setActiveScreen('security')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(lang, 'الأمان', 'Security')}
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({ language: lang === 'ar' ? 'en' : 'ar' })
              }
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#141320] border border-white/10 text-xs font-medium text-white hover:border-[#D4AF37]/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'ar' ? 'EN' : 'عربي'}
            </button>
          </div>
        </header>

        {/* Dynamic Island-Inspired Live Status Capsule */}
        <DynamicIslandBar
          lang={lang}
          settings={state.settings}
          isListening={isListening}
          awaitingConfirmation={Boolean(context.pendingConfirmation)}
          lastIntentLabel={state.history[0]?.intents?.[0] || null}
        />

        {/* Active Screen Viewport with Smooth Spring Transition */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeScreen}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
          {activeScreen === 'assistant' && (
            <VoiceAssistantScreen
              lang={lang}
              settings={state.settings}
              deviceState={state.deviceState}
              context={context}
              favorites={state.favorites}
              lastLog={state.history[0] || null}
              micPermissionGranted={micGranted}
              isListening={isListening}
              onListeningChange={setIsListening}
              onExecuteCommand={handleExecuteCommand}
              onUpdateSettings={handleUpdateSettings}
              onEmergencyStop={handleEmergencyStop}
              onToggleContinuous={() =>
                handleUpdateSettings({
                  continuousListening: !state.settings.continuousListening,
                })
              }
              onNavigateFavorites={() => setActiveScreen('favorites')}
            />
          )}

          {activeScreen === 'dashboard' && (
            <DashboardScreen
              lang={lang}
              deviceState={state.deviceState}
              permissions={state.permissions}
              history={state.history}
              customCommands={state.customCommands}
              onRunCommand={handleExecuteCommand}
              onNavigate={setActiveScreen}
            />
          )}

          {activeScreen === 'commands' && (
            <CommandsScreen
              lang={lang}
              customCommands={state.customCommands}
              onCreateMacro={(macro: CustomCommand) =>
                setState((prev) => ({
                  ...prev,
                  customCommands: [macro, ...prev.customCommands],
                }))
              }
              onDeleteMacro={(id) =>
                setState((prev) => ({
                  ...prev,
                  customCommands: prev.customCommands.filter((m) => m.id !== id),
                }))
              }
              onExecutePhrase={(phrase) => {
                handleExecuteCommand(phrase);
                setActiveScreen('assistant');
              }}
            />
          )}

          {activeScreen === 'favorites' && (
            <FavoritesScreen
              lang={lang}
              favorites={state.favorites}
              onAddFavorite={(phrase, labelAr) =>
                setState((prev) => ({
                  ...prev,
                  favorites: [
                    {
                      id: `fav_${Date.now()}`,
                      phrase,
                      labelAr,
                      labelEn: labelAr,
                      usageCount: 0,
                    },
                    ...prev.favorites,
                  ],
                }))
              }
              onRemoveFavorite={(id) =>
                setState((prev) => ({
                  ...prev,
                  favorites: prev.favorites.filter((f) => f.id !== id),
                }))
              }
              onRunFavorite={(phrase) => {
                handleExecuteCommand(phrase);
                setActiveScreen('assistant');
              }}
            />
          )}

          {activeScreen === 'apps' && (
            <AppsScreen
              lang={lang}
              apps={state.apps}
              onToggleFavoriteApp={(id) =>
                setState((prev) => ({
                  ...prev,
                  apps: prev.apps.map((a) =>
                    a.id === id ? { ...a, isFavorite: !a.isFavorite } : a,
                  ),
                }))
              }
              onToggleInstalledApp={(id) =>
                setState((prev) => ({
                  ...prev,
                  apps: prev.apps.map((a) =>
                    a.id === id ? { ...a, installed: a.installed === false } : a,
                  ),
                }))
              }
              onLaunchAppByVoice={(phrase) => {
                handleExecuteCommand(phrase);
                setActiveScreen('assistant');
              }}
            />
          )}

          {activeScreen === 'contacts' && (
            <ContactsScreen
              lang={lang}
              contacts={state.contacts}
              contactsGranted={contactsGranted}
              onTriggerVoiceCommand={(phrase) => {
                handleExecuteCommand(phrase);
                setActiveScreen('assistant');
              }}
            />
          )}

          {activeScreen === 'history' && (
            <HistoryScreen
              lang={lang}
              history={state.history}
              onClearHistory={() => setState((prev) => ({ ...prev, history: [] }))}
              onReplay={(phrase) => {
                handleExecuteCommand(phrase);
                setActiveScreen('assistant');
              }}
            />
          )}

          {activeScreen === 'permissions' && (
            <PermissionsScreen
              lang={lang}
              permissions={state.permissions}
              onTogglePermission={handleTogglePermission}
            />
          )}

          {activeScreen === 'security' && (
            <SecurityScreen
              lang={lang}
              onEmergencyStop={handleEmergencyStop}
            />
          )}

          {activeScreen === 'settings' && (
            <SettingsScreen
              lang={lang}
              settings={state.settings}
              fullState={state}
              onUpdateSettings={handleUpdateSettings}
              onImportJson={(jsonText) => {
                const res = parseImportedBundle(jsonText, state);
                if (res.ok) {
                  setState(res.next);
                  return { ok: true };
                }
                return { ok: false, error: res.error };
              }}
              onClearHistory={() => setState((prev) => ({ ...prev, history: [] }))}
              onWipeAllData={() => {
                const fresh = createInitialPersistedState();
                fresh.onboardingComplete = true;
                setState(fresh);
                setContext({
                  lastAppOpened: null,
                  lastContactMentioned: null,
                  pendingConfirmation: null,
                });
              }}
            />
          )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar with 3D Digital SVG Icons */}
      <nav
        aria-label={t(lang, 'شريط التنقل السفلي', 'Mobile Bottom Navigation')}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-15 bg-[#0A0914]/92 backdrop-blur-2xl border-t border-white/[0.12] grid grid-cols-4 items-center px-1.5"
      >
        {(
          [
            { id: 'assistant', ar: 'المساعد', en: 'Voice' },
            { id: 'dashboard', ar: 'التحكم', en: 'Dash' },
            { id: 'commands', ar: 'الأوامر', en: 'Macros' },
            { id: 'security', ar: 'الأمان', en: 'Security' },
          ] as const
        ).map((tab) => {
          const active = activeScreen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveScreen(tab.id)}
              className={`h-12 mx-0.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                active ? 'glass-lens-active text-[#FDE68A]' : 'text-[#8E89A6]'
              }`}
            >
              <Digital3DIcon kind={tab.id} active={active} size={22} />
              <span className="text-[10px] font-medium">{t(lang, tab.ar, tab.en)}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Glassy Drawer with 3D Digital SVG Icons */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-72 max-w-[85vw] glassy-sidebar-shell rounded-e-[28px] p-4 flex flex-col justify-between h-full overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.1]">
                <span className="text-sm font-bold text-white">AHG VOICE 3D</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label={t(lang, 'إغلاق القائمة', 'Close menu')}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#A9A5BD]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <div className="space-y-1.5">
                {NAV_ITEMS.map((item) => {
                  const active = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveScreen(item.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={`w-full min-h-[44px] px-3 py-1.5 rounded-2xl text-xs font-medium flex items-center gap-2.5 ${
                        active ? 'glass-lens-active text-white' : 'text-[#B5B0C9]'
                      }`}
                    >
                      <Digital3DIcon kind={item.id} active={active} size={22} />
                      <span>{t(lang, item.labelAr, item.labelEn)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                handleEmergencyStop();
                setMobileDrawerOpen(false);
              }}
              className="mt-4 w-full min-h-[44px] px-3 py-2 rounded-2xl bg-red-950/65 border border-red-500/40 text-xs font-semibold text-red-100 flex items-center justify-center gap-2"
            >
              <Digital3DIcon kind="emergency" size={20} />
              <span>{t(lang, 'إيقاف طوارئ', 'Emergency Stop')}</span>
            </button>
          </div>
          <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}
    </div>
  );
}

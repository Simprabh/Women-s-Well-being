import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext.js';
import { ThemeProvider } from '../src/context/ThemeContext.js';
import { ThemeToggleButton } from '../src/components/common/ThemeToggleButton.js';
import { TopNav } from '../src/components/layout/TopNav.js';
import { DashboardShell } from '../src/components/layout/DashboardShell.js';
import { Footer } from '../src/components/layout/Footer.js';
import { InfoModal } from '../src/features/legal/InfoModal.js';
import { LandingPage } from '../src/features/landing/LandingPage.js';
import { LoginPage } from '../src/features/auth/LoginPage.js';
import { RegisterPage } from '../src/features/auth/RegisterPage.js';
import { DashboardPage } from '../src/features/dashboard/DashboardPage.js';
import { SosPage } from '../src/features/sos/SosPage.js';
import { SelfDefencePage } from '../src/features/self-defence/SelfDefencePage.js';
import { AwarenessPage } from '../src/features/awareness/AwarenessPage.js';
import { GbvSupportPage } from '../src/features/gbv-support/GbvSupportPage.js';
import { HealthPcosPage } from '../src/features/health/HealthPcosPage.js';
import { GbvAnalyticsPage } from '../src/features/gbv-analytics/GbvAnalyticsPage.js';
import { AiAssistantPage } from '../src/features/ai-assistant/AiAssistantPage.js';
import { ProfileSettingsPage } from '../src/features/profile/ProfileSettingsPage.js';

function createMockAuth(authenticated: boolean): AuthContextValue {
  return {
    isConfigured: true,
    configMessage: null,
    session: authenticated
      ? ({ access_token: 'mock-jwt', user: { id: 'user-redesign-1' } } as never)
      : null,
    user: authenticated
      ? ({ id: 'user-redesign-1', email: 'maya@example.com' } as never)
      : null,
    profile: authenticated
      ? {
          id: 'user-redesign-1',
          full_name: 'Maya Patel',
          preferred_language: 'en',
          discreet_mode_enabled: false,
          created_at: '2026-12-01T10:00:00.000Z',
          updated_at: '2026-12-01T10:00:00.000Z',
        }
      : null,
    authLoading: false,
    profileLoading: false,
    profileError: null,
    sessionExpiredMessage: null,
    passwordRecoveryMode: false,
    clearSessionExpiredMessage: () => {},
    clearPasswordRecoveryMode: () => {},
    signUpWithEmail: async () => ({ ok: true, message: '' }),
    signInWithEmail: async () => ({ ok: true, message: '' }),
    resendConfirmationEmail: async () => ({ ok: true, message: '' }),
    requestPasswordReset: async () => ({ ok: true, message: '' }),
    completePasswordReset: async () => ({ ok: true, message: '' }),
    refreshProfile: async () => {},
    updateProfile: async () => ({ ok: true, message: '' }),
    handleSessionExpired: async () => {},
    signOut: async () => {},
  };
}

function renderWithProviders(element: React.ReactElement, authenticated = true): string {
  return renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        AuthContext.Provider,
        { value: createMockAuth(authenticated) },
        element
      )
    )
  );
}

const TECHNICAL_JARGON_PATTERN =
  /PostgreSQL|Firestore|Supabase|Row-Level Security|fn_trigger_demo_sos|IT505|HTTP 503|\/api\/|demo_awareness_001|\bDay\s+[1367](?!\s*–)/i;

test('Prompt 32 Theme System: defines official SafeStride color tokens, class-based dark variant, and pre-paint init script', () => {
  const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.match(indexCss, /@custom-variant dark/);
  for (const hex of [
    '#160F24',
    '#581845',
    '#6D28D9',
    '#A78BFA',
    '#E84C88',
    '#F5F3FF',
    '#1E293B',
    '#DC2626',
    '#15803D',
  ]) {
    assert.ok(indexCss.includes(hex), `Expected src/index.css to define color token ${hex}`);
  }
  assert.match(indexCss, /\.sos-trigger-ring/);
  assert.match(indexCss, /prefers-reduced-motion:\s*reduce/);

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.match(indexHtml, /safestride_theme/);
  assert.match(indexHtml, /prefers-color-scheme:\s*dark/);
  assert.match(indexHtml, /classList\.add\(['"]dark['"]\)/);

  const toggleHtml = renderWithProviders(React.createElement(ThemeToggleButton), false);
  assert.match(toggleHtml, /aria-label=/);
  assert.match(toggleHtml, /Switch to dark mode/i);
});

test('Prompt 32 & 32B Landing Page: preserves exact headline, subtitle, new editorial imagery, structured bands, and removes technical jargon', () => {
  const html = renderWithProviders(
    React.createElement(LandingPage, { onNavigate: () => {} }),
    false
  );

  assert.match(html, /SafeStride — Your Safety\. Your Strength\. Your Journey\./);
  assert.match(html, /Stay connected\. Stay informed\. Stay empowered\./);
  assert.match(html, /safestride_hero_stride_1796832334631\.jpg/);
  assert.match(html, /safestride_connected_trust_1796832335668\.jpg/);
  assert.match(html, /safestride_pcos_wellness_1795993019483\.jpg/);
  assert.match(html, /safestride_self_defence_1795993020253\.jpg/);
  assert.match(html, /safestride_support_haven_1796832334599\.jpg/);
  assert.match(html, /safestride_awareness_studio_1796832336180\.jpg/);
  assert.equal(html.includes('safestride_hero_banner_1795993019867.jpg'), false);
  assert.match(html, /Personal Safety &amp; Emergency SOS/);
  assert.match(html, /Up to 5 Prioritized Trusted Contacts/);
  assert.match(html, /AI-Powered Educational Guidance/);
  assert.match(html, /Privacy &amp; Responsible Technology/);
  assert.equal(html.includes('<script'), false);
  assert.equal(
    TECHNICAL_JARGON_PATTERN.test(html),
    false,
    `Unexpected technical jargon in LandingPage: ${html.match(TECHNICAL_JARGON_PATTERN)?.[0]}`
  );
});

test('Prompt 32 Ordinary User Screens: clean plain-language copy, preserved safety notices, and theme preferences', () => {
  const noop = () => {};

  const publicAndAuthPages: Array<{ name: string; html: string }> = [
    {
      name: 'TopNav',
      html: renderWithProviders(
        React.createElement(TopNav, {
          currentPage: 'landing',
          onNavigate: noop,
          onQuickExit: noop,
        }),
        false
      ),
    },
    {
      name: 'LoginPage',
      html: renderWithProviders(React.createElement(LoginPage, { onNavigate: noop }), false),
    },
    {
      name: 'RegisterPage',
      html: renderWithProviders(React.createElement(RegisterPage, { onNavigate: noop }), false),
    },
    {
      name: 'Footer',
      html: renderWithProviders(
        React.createElement(Footer, { onOpenDialog: noop, onNavigate: noop }),
        false
      ),
    },
    {
      name: 'InfoModal(privacy)',
      html: renderWithProviders(
        React.createElement(InfoModal, { dialogId: 'privacy', onClose: noop }),
        false
      ),
    },
    {
      name: 'InfoModal(terms)',
      html: renderWithProviders(
        React.createElement(InfoModal, { dialogId: 'terms', onClose: noop }),
        false
      ),
    },
    {
      name: 'InfoModal(about)',
      html: renderWithProviders(
        React.createElement(InfoModal, { dialogId: 'about', onClose: noop }),
        false
      ),
    },
    {
      name: 'InfoModal(contact)',
      html: renderWithProviders(
        React.createElement(InfoModal, { dialogId: 'contact', onClose: noop }),
        false
      ),
    },
  ];

  const workspacePages: Array<{ name: string; html: string }> = [
    {
      name: 'DashboardShell',
      html: renderWithProviders(
        React.createElement(DashboardShell, {
          currentPage: 'dashboard',
          onNavigate: noop,
          onQuickExit: noop,
          pageTitle: 'Dashboard',
          children: React.createElement('div', null, 'Workspace body'),
        })
      ),
    },
    {
      name: 'DashboardPage',
      html: renderWithProviders(React.createElement(DashboardPage, { onNavigate: noop })),
    },
    {
      name: 'SosPage',
      html: renderWithProviders(React.createElement(SosPage)),
    },
    {
      name: 'SelfDefencePage',
      html: renderWithProviders(React.createElement(SelfDefencePage)),
    },
    {
      name: 'AwarenessPage',
      html: renderWithProviders(React.createElement(AwarenessPage)),
    },
    {
      name: 'GbvSupportPage',
      html: renderWithProviders(React.createElement(GbvSupportPage)),
    },
    {
      name: 'HealthPcosPage',
      html: renderWithProviders(React.createElement(HealthPcosPage)),
    },
    {
      name: 'GbvAnalyticsPage',
      html: renderWithProviders(React.createElement(GbvAnalyticsPage)),
    },
    {
      name: 'AiAssistantPage(chat)',
      html: renderWithProviders(React.createElement(AiAssistantPage, { initialTab: 'chat' })),
    },
    {
      name: 'ProfileSettingsPage',
      html: renderWithProviders(React.createElement(ProfileSettingsPage)),
    },
  ];

  for (const { name, html } of [...publicAndAuthPages, ...workspacePages]) {
    assert.equal(html.includes('<script'), false, `${name} rendered unexpected <script> tag`);
    const jargonMatch = html.match(TECHNICAL_JARGON_PATTERN);
    assert.equal(
      jargonMatch,
      null,
      `Found unnecessary technical jargon "${jargonMatch?.[0]}" on ordinary screen ${name}`
    );
  }

  // Preserved critical domain and UX invariants
  const sosHtml = workspacePages.find((p) => p.name === 'SosPage')!.html;
  assert.match(sosHtml, /PERSONAL SOS/);
  assert.doesNotMatch(sosHtml, /Demonstration Mode/);
  assert.match(sosHtml, /Consent Required/);
  assert.match(sosHtml, /never dispatches or contacts emergency responders/);

  const profileHtml = workspacePages.find((p) => p.name === 'ProfileSettingsPage')!.html;
  assert.match(profileHtml, /Appearance Theme/);
  assert.match(profileHtml, /System Default/);
  assert.match(profileHtml, /Light Mode/);
  assert.match(profileHtml, /Dark Mode/);

  const pcosHtml = workspacePages.find((p) => p.name === 'HealthPcosPage')!.html;
  assert.match(pcosHtml, /Your private wellness journal/);

  const shellHtml = workspacePages.find((p) => p.name === 'DashboardShell')!.html;
  assert.match(shellHtml, /Technical Evaluation/);

  const assistantHtml = workspacePages.find((p) => p.name === 'AiAssistantPage(chat)')!.html;
  assert.match(assistantHtml, /Monitoring &amp; Token Cost/);
  assert.match(assistantHtml, /Evaluation Benchmarks \(22\)/);
  assert.match(assistantHtml, /External AI Privacy Notice/);
  assert.match(assistantHtml, /Emergency &amp; Medical Safety Disclaimer/);

  // Prompt 32B editorial resource & command workspace verification
  const selfDefenceHtml = workspacePages.find((p) => p.name === 'SelfDefencePage')!.html;
  assert.match(selfDefenceHtml, /safestride_self_defence_1795993020253\.jpg/);

  const awarenessHtml = workspacePages.find((p) => p.name === 'AwarenessPage')!.html;
  assert.match(awarenessHtml, /safestride_awareness_studio_1796832336180\.jpg/);

  const gbvSupportHtml = workspacePages.find((p) => p.name === 'GbvSupportPage')!.html;
  assert.match(gbvSupportHtml, /safestride_support_haven_1796832334599\.jpg/);

  const dashboardHtml = workspacePages.find((p) => p.name === 'DashboardPage')!.html;
  assert.match(dashboardHtml, /Welcome, Maya Patel/);
  assert.match(dashboardHtml, /sos-trigger-ring/);
  assert.match(dashboardHtml, /Open SOS/);
  assert.match(dashboardHtml, /Women’s Health &amp; PCOS/);
  assert.match(dashboardHtml, /Ask the AI Safety &amp; Wellbeing Guide/);
});

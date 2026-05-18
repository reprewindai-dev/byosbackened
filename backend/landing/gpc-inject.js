/**
 * GPC (Governed Plan Compiler) Integration
 * Injects GPC into the Veklom Workspace nav and handles GPC functionality.
 * 
 * Roles:
 * - Playground: Test AI workflows interactively
 * - GPC: Compile tested workflows into governed operational plans
 * - Pipelines: Operationalize repeatable workflows
 * - Marketplace: Package/install/sell approved assets
 * - Compliance/Monitoring: Prove + audit execution
 */

(function () {
  'use strict';

  const API_BASE = window.__VEKLOM_API_BASE__ || 'https://api.veklom.com';
  const GPC_ROUTES = {
    execute: `${API_BASE}/api/v1/internal/uacp/execute`,
    compile: `${API_BASE}/api/v1/intents/compile`,
    gpcCompile: `${API_BASE}/api/v1/gpc/compile`,
    plans: `${API_BASE}/api/v1/plans`
  };

  let gpcRouteVerified = false;
  let gpcRouteEndpoint = null;

  // Probe backend routes to find working GPC endpoint
  async function probeBackendRoutes() {
    console.log('[GPC] Probing backend routes...');
    
    for (const [name, url] of Object.entries(GPC_ROUTES)) {
      try {
        const response = await fetch(url, { 
          method: 'OPTIONS',
          headers: { 'Accept': 'application/json' }
        });
        
        if (response.ok || response.status === 405) {
          console.log(`[GPC] Route verified: ${name} → ${url}`);
          gpcRouteVerified = true;
          gpcRouteEndpoint = url;
          return { verified: true, endpoint: url, name };
        }
      } catch (err) {
        console.log(`[GPC] Route ${name} not available: ${err.message}`);
      }
    }
    
    console.warn('[GPC] No backend routes verified - using fallback mode');
    return { verified: false, endpoint: null, name: null };
  }

  // Wait for React app to mount
  function waitForApp() {
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        // Look for common React app indicators
        const root = document.getElementById('root');
        const nav = document.querySelector('nav');
        
        if (root && (root.children.length > 0 || nav)) {
          clearInterval(checkInterval);
          console.log('[GPC] React app mounted');
          resolve();
        }
      }, 100);
    });
  }

  // Inject GPC nav item between Playground and Marketplace
  function injectGPCNav() {
    console.log('[GPC] Injecting GPC nav item...');
    
    // Find nav - try multiple selectors
    const navSelectors = [
      'nav ul',
      '[role="navigation"] ul',
      '.sidebar ul',
      '.nav-menu',
      'aside ul'
    ];
    
    let navList = null;
    for (const selector of navSelectors) {
      navList = document.querySelector(selector);
      if (navList) break;
    }
    
    if (!navList) {
      console.warn('[GPC] Nav list not found - will retry');
      return false;
    }
    
    // Find Playground and Marketplace items
    const navItems = Array.from(navList.querySelectorAll('li, a'));
    let playgroundIndex = -1;
    let marketplaceIndex = -1;
    
    navItems.forEach((item, index) => {
      const text = item.textContent.toLowerCase();
      if (text.includes('playground')) playgroundIndex = index;
      if (text.includes('marketplace')) marketplaceIndex = index;
    });
    
    if (playgroundIndex === -1) {
      console.warn('[GPC] Playground nav item not found');
      return false;
    }
    
    // Check if GPC already exists
    const existingGPC = navItems.find(item => item.textContent.toLowerCase().includes('gpc'));
    if (existingGPC) {
      console.log('[GPC] GPC nav item already exists');
      return true;
    }
    
    // Create GPC nav item
    const gpcItem = document.createElement('li');
    gpcItem.className = navItems[playgroundIndex].className || '';
    
    const gpcLink = document.createElement('a');
    gpcLink.href = '#/gpc';
    gpcLink.textContent = 'GPC';
    gpcLink.title = 'Governed Plan Compiler';
    
    // Copy styles from Playground
    if (navItems[playgroundIndex].querySelector('a')) {
      const playgroundLink = navItems[playgroundIndex].querySelector('a');
      gpcLink.className = playgroundLink.className || '';
      gpcLink.style.cssText = playgroundLink.style.cssText;
    }
    
    gpcItem.appendChild(gpcLink);
    
    // Insert after Playground
    const insertAfter = marketplaceIndex > playgroundIndex && marketplaceIndex === playgroundIndex + 1 
      ? navItems[playgroundIndex] 
      : navItems[playgroundIndex];
    
    if (insertAfter.nextSibling) {
      navList.insertBefore(gpcItem, insertAfter.nextSibling);
    } else {
      navList.appendChild(gpcItem);
    }
    
    console.log('[GPC] GPC nav item injected');
    return true;
  }

  // Inject "Compile with GPC" button in Playground
  function injectPlaygroundHandoff() {
    // This runs when on the /playground route
    if (!window.location.hash.includes('playground')) return;
    
    console.log('[GPC] Injecting Playground → GPC handoff...');
    
    // Look for Playground action area (buttons, forms, etc.)
    const actionSelectors = [
      '.playground-actions',
      '.action-buttons',
      'button[type="submit"]',
      'form button:last-child'
    ];
    
    let actionArea = null;
    for (const selector of actionSelectors) {
      const el = document.querySelector(selector);
      if (el) {
        actionArea = el.parentElement || el;
        break;
      }
    }
    
    if (!actionArea) {
      console.warn('[GPC] Playground action area not found');
      return;
    }
    
    // Check if button already exists
    if (document.getElementById('gpc-compile-btn')) return;
    
    // Create "Compile with GPC" button
    const gpcButton = document.createElement('button');
    gpcButton.id = 'gpc-compile-btn';
    gpcButton.textContent = '📋 Compile with GPC';
    gpcButton.title = 'Compile this workflow into a governed operational plan';
    gpcButton.className = 'btn btn-secondary';
    gpcButton.style.cssText = 'margin-left: 12px; background: linear-gradient(135deg, #FF6B35, #F7931E); border: none; color: white; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: 500;';
    
    gpcButton.onclick = () => {
      // Extract Playground state
      const playgroundState = extractPlaygroundState();
      
      // Navigate to GPC with payload
      window.location.hash = '#/gpc';
      
      // Store payload for GPC to read
      sessionStorage.setItem('gpc_handoff_payload', JSON.stringify(playgroundState));
      
      console.log('[GPC] Handing off to GPC:', playgroundState);
    };
    
    actionArea.appendChild(gpcButton);
    console.log('[GPC] Playground handoff button injected');
  }

  // Extract Playground state
  function extractPlaygroundState() {
    // Try to extract from DOM
    const promptEl = document.querySelector('textarea[placeholder*="prompt" i], textarea[name="prompt"], #prompt');
    const modelEl = document.querySelector('select[name="model"], input[name="model"]');
    const providerEl = document.querySelector('select[name="provider"], input[name="provider"]');
    
    return {
      prompt: promptEl?.value || '',
      model: modelEl?.value || 'gpt-4',
      provider: providerEl?.value || 'openai',
      tenantPolicy: 'default',
      evidenceRequirements: ['audit_log', 'compliance_check'],
      riskTier: 'medium',
      costEstimate: null,
      qualityEstimate: null,
      failureRisk: null,
      deploymentIntent: 'production',
      timestamp: new Date().toISOString()
    };
  }

  // Render GPC UI
  function renderGPCUI() {
    if (!window.location.hash.includes('gpc')) return;
    
    console.log('[GPC] Rendering GPC UI...');
    
    // Find main content area
    const mainSelectors = ['main', '#root > div', '.content', '[role="main"]'];
    let mainArea = null;
    for (const selector of mainSelectors) {
      mainArea = document.querySelector(selector);
      if (mainArea) break;
    }
    
    if (!mainArea) {
      console.warn('[GPC] Main area not found');
      return;
    }
    
    // Clear existing content
    mainArea.innerHTML = '';
    
    // Get handoff payload if exists
    const handoffPayload = sessionStorage.getItem('gpc_handoff_payload');
    let payload = null;
    if (handoffPayload) {
      try {
        payload = JSON.parse(handoffPayload);
        sessionStorage.removeItem('gpc_handoff_payload');
      } catch (e) {
        console.error('[GPC] Failed to parse handoff payload:', e);
      }
    }
    
    // Create GPC UI
    const gpcContainer = document.createElement('div');
    gpcContainer.className = 'gpc-container';
    gpcContainer.style.cssText = 'padding: 24px; max-width: 1200px; margin: 0 auto;';
    
    gpcContainer.innerHTML = `
      <div style="margin-bottom: 32px;">
        <h1 style="font-size: 32px; font-weight: 700; margin-bottom: 8px; background: linear-gradient(135deg, #FF6B35, #F7931E); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">
          GPC — Governed Plan Compiler
        </h1>
        <p style="color: #888; font-size: 14px;">
          Compile tested workflows from Playground into governed operational plans with compliance, cost control, and audit trails.
        </p>
      </div>
      
      ${!gpcRouteVerified ? `
        <div style="background: linear-gradient(135deg, rgba(255,107,53,0.1), rgba(247,147,30,0.1)); border: 2px solid #FF6B35; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
          <strong style="color: #FF6B35;">⚠️ Fallback Mode</strong>
          <p style="margin-top: 8px; color: #666; line-height: 1.6;">
            GPC backend route not verified. Backend routes tested:<br/>
            <code style="background: rgba(0,0,0,0.05); padding: 2px 6px; border-radius: 4px; font-size: 12px; display: block; margin-top: 8px;">
              ${Object.values(GPC_ROUTES).join('<br/>')}
            </code>
          </p>
          <p style="margin-top: 12px; color: #888; font-size: 13px;">
            You can still use GPC UI — execution will be simulated locally until backend is connected.
          </p>
        </div>
      ` : `
        <div style="background: linear-gradient(135deg, rgba(0,200,0,0.1), rgba(0,150,0,0.1)); border: 2px solid #00c853; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
          <strong style="color: #00c853;">✅ Backend Connected</strong>
          <p style="margin-top: 8px; color: #666;">
            GPC endpoint: <code style="background: rgba(0,0,0,0.05); padding: 2px 6px; border-radius: 4px; font-size: 12px;">${gpcRouteEndpoint}</code>
          </p>
        </div>
      `}
      
      ${payload ? `
        <div style="background: #f9f9f9; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
          <h3 style="font-size: 18px; font-weight: 600; margin-bottom: 16px;">Workflow from Playground</h3>
          <div style="font-family: monospace; font-size: 13px; line-height: 1.8;">
            <div><strong>Prompt:</strong> ${payload.prompt || '(empty)'}</div>
            <div><strong>Model:</strong> ${payload.model}</div>
            <div><strong>Provider:</strong> ${payload.provider}</div>
            <div><strong>Risk Tier:</strong> ${payload.riskTier}</div>
            <div><strong>Deployment Intent:</strong> ${payload.deploymentIntent}</div>
          </div>
          <button id="gpc-compile-btn" style="margin-top: 16px; background: linear-gradient(135deg, #FF6B35, #F7931E); border: none; color: white; padding: 12px 24px; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 14px;">
            ⚙️ Compile Plan
          </button>
        </div>
      ` : `
        <div style="background: #f9f9f9; border-radius: 12px; padding: 40px; text-align: center; color: #999;">
          <p style="font-size: 16px; margin-bottom: 12px;">No workflow loaded</p>
          <p style="font-size: 14px;">Go to <a href="#/playground" style="color: #FF6B35; font-weight: 600;">Playground</a> and click <strong>"Compile with GPC"</strong> to compile a workflow.</p>
        </div>
      `}
      
      <div id="gpc-output" style="margin-top: 24px;"></div>
    `;
    
    mainArea.appendChild(gpcContainer);
    
    // Attach compile handler if payload exists
    if (payload) {
      const compileBtn = document.getElementById('gpc-compile-btn');
      if (compileBtn) {
        compileBtn.onclick = () => compileWorkflow(payload);
      }
    }
    
    console.log('[GPC] GPC UI rendered');
  }

  // Compile workflow
  async function compileWorkflow(payload) {
    console.log('[GPC] Compiling workflow...', payload);
    
    const outputDiv = document.getElementById('gpc-output');
    if (!outputDiv) return;
    
    outputDiv.innerHTML = '<div style="color: #888; padding: 20px; text-align: center;">⚙️ Compiling...</div>';
    
    try {
      if (gpcRouteVerified && gpcRouteEndpoint) {
        // Real backend execution
        const response = await fetch(gpcRouteEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('veklom_token') || ''}` 
          },
          body: JSON.stringify(payload)
        });
        
        const result = await response.json();
        
        outputDiv.innerHTML = `
          <div style="background: #f0f8ff; border-radius: 12px; padding: 20px;">
            <h3 style="color: #00c853; margin-bottom: 16px;">✅ Compilation Complete</h3>
            <pre style="background: white; padding: 16px; border-radius: 8px; overflow: auto; font-size: 12px;">${JSON.stringify(result, null, 2)}</pre>
          </div>
        `;
      } else {
        // Fallback simulation
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        const mockPlan = {
          planId: `plan_${Date.now()}`,
          status: 'compiled',
          workflow: payload,
          governance: {
            complianceChecks: ['HIPAA', 'GDPR'],
            budgetLimit: 10.00,
            auditEnabled: true
          },
          executionEstimate: {
            cost: 0.05,
            latency: '~2s',
            reliability: 0.99
          },
          createdAt: new Date().toISOString()
        };
        
        outputDiv.innerHTML = `
          <div style="background: #fff3cd; border-radius: 12px; padding: 20px; border: 2px solid #ffc107;">
            <h3 style="color: #FF6B35; margin-bottom: 16px;">⚠️ Simulated Compilation (Fallback Mode)</h3>
            <p style="color: #666; margin-bottom: 16px;">Backend not connected — this is a local simulation.</p>
            <pre style="background: white; padding: 16px; border-radius: 8px; overflow: auto; font-size: 12px;">${JSON.stringify(mockPlan, null, 2)}</pre>
          </div>
        `;
      }
    } catch (err) {
      console.error('[GPC] Compilation error:', err);
      outputDiv.innerHTML = `
        <div style="background: #ffe5e5; border-radius: 12px; padding: 20px; border: 2px solid #ff4444;">
          <h3 style="color: #ff4444; margin-bottom: 8px;">❌ Compilation Failed</h3>
          <p style="color: #666;">${err.message}</p>
        </div>
      `;
    }
  }

  // Monitor hash changes and handle GPC route
  function handleHashChange() {
    if (window.location.hash.includes('gpc')) {
      renderGPCUI();
    } else if (window.location.hash.includes('playground')) {
      setTimeout(injectPlaygroundHandoff, 500);
    }
  }

  // Initialize
  async function init() {
    console.log('[GPC] Initializing GPC integration...');
    
    // Probe backend routes first
    await probeBackendRoutes();
    
    // Wait for React app
    await waitForApp();
    
    // Inject GPC nav
    let navInjected = injectGPCNav();
    
    // Retry nav injection if failed
    if (!navInjected) {
      setTimeout(() => {
        injectGPCNav();
      }, 1000);
    }
    
    // Handle current route
    handleHashChange();
    
    // Listen for route changes
    window.addEventListener('hashchange', handleHashChange);
    
    // Observe DOM mutations for nav re-injection
    const observer = new MutationObserver(() => {
      if (!document.querySelector('a[href="#/gpc"]')) {
        injectGPCNav();
      }
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    console.log('[GPC] GPC integration complete');
  }

  // Run on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

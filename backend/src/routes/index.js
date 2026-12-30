const logger = require('../logger');

function registerRoute(app, routePath, errorEvent) {
  try {
    const router = require(routePath.module);
    if (routePath.prefix) {
      app.use(routePath.prefix, router);
    } else {
      app.use(router);
    }
  } catch (error) {
    logger.error({ err: error }, errorEvent);
  }
}

function registerRoutes(app) {
  [
    { module: './models', errorEvent: 'routes_models_register_failed' },
    { module: './evidence', errorEvent: 'routes_evidence_register_failed' },
    { module: './driftMonitoring', prefix: '/v1/drift', errorEvent: 'routes_drift_register_failed' },
    { module: './accessRequests', errorEvent: 'routes_access_requests_register_failed' },
    { module: './careers', prefix: '/api/careers', errorEvent: 'routes_careers_register_failed' },
    { module: './newsletter', prefix: '/api/newsletter', errorEvent: 'routes_newsletter_register_failed' },
    { module: './tenants', errorEvent: 'routes_tenants_register_failed' },
    { module: './billing', errorEvent: 'routes_billing_register_failed' },
    { module: './stripe-webhooks', errorEvent: 'routes_stripe_webhooks_register_failed' },
    { module: './notifications', errorEvent: 'routes_notifications_register_failed' },
    { module: './enterpriseSSO', prefix: '/auth/sso', errorEvent: 'routes_enterprise_sso_register_failed' },
    { module: './modelRetraining', prefix: '/api', errorEvent: 'routes_model_retraining_register_failed' },
    { module: './federated', prefix: '/api/federated', errorEvent: 'routes_federated_register_failed' },
    { module: './governance', prefix: '/api/governance', errorEvent: 'routes_governance_register_failed' },
    { module: './policies', errorEvent: 'routes_policies_register_failed' },
    { module: './modelComparison', errorEvent: 'routes_model_comparison_register_failed' },
  ].forEach(route => registerRoute(app, route, route.errorEvent));
}

module.exports = registerRoutes;

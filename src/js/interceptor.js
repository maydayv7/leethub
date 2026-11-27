// Only strings cross the page/content-script boundary so both browsers can read the events.
(() => {
  function inspectSolution(body) {
    if (typeof body !== 'string') return;
    try {
      const { operationName, variables } = JSON.parse(body);
      if (operationName !== 'ugcArticlePublishSolution') return;
      const { questionSlug, content, title } = variables?.data ?? {};
      if (questionSlug && content) {
        window.dispatchEvent(
          new CustomEvent('leetHubSolutionPost', {
            detail: JSON.stringify({ questionSlug, content, title }),
          }),
        );
      }
    } catch {
      // Other GraphQL requests can use a different body format
    }
  }

  function recordSubmission(data) {
    if (data?.submission_id) {
      window.dispatchEvent(
        new CustomEvent('leetHubSubmissionId', { detail: String(data.submission_id) }),
      );
    }
  }

  const submit = /\/problems\/[^/]+\/submit\/?(?:\?|$)/;
  const graphql = /\/graphql\/?(?:\?|$)/;
  const originalFetch = window.fetch;
  window.fetch = async function (resource, options) {
    const url = resource?.url ?? String(resource);
    const method = (options?.method ?? resource?.method ?? 'GET').toUpperCase();
    const body =
      method === 'POST' && graphql.test(url) && !options?.body && resource instanceof Request
        ? resource
            .clone()
            .text()
            .catch(() => null)
        : null;
    const response = await originalFetch.apply(this, arguments);
    if (response.ok && method === 'POST') {
      if (submit.test(url))
        response
          .clone()
          .json()
          .then(recordSubmission)
          .catch(() => {});
      if (graphql.test(url)) inspectSolution(options?.body ?? (await body));
    }
    return response;
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  const requests = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url, ...args) {
    requests.set(this, { method: method.toUpperCase(), url: String(url) });
    return originalOpen.call(this, method, url, ...args);
  };
  XMLHttpRequest.prototype.send = function (body) {
    const request = requests.get(this);
    if (request?.method === 'POST' && (submit.test(request.url) || graphql.test(request.url))) {
      this.addEventListener(
        'load',
        () => {
          if (this.status < 200 || this.status >= 300) return;
          if (graphql.test(request.url)) return inspectSolution(body);
          try {
            recordSubmission(
              this.responseType === 'json' ? this.response : JSON.parse(this.responseText),
            );
          } catch {
            // Only submission responses have an ID
          }
        },
        { once: true },
      );
    }
    return originalSend.apply(this, arguments);
  };
})();

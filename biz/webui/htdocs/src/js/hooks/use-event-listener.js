var React = require('react');

/**
 * useEventListener — Custom hook that wraps the events.on / events.off
 * subscribe/cleanup pattern used across 25+ components.
 *
 * The `events` module is a jQuery object ($({}) — a jQuery event emitter),
 * so events.on(type, handler) / events.off(type, handler) follow jQuery API.
 *
 * This hook automatically calls events.off on unmount for every registered
 * listener, preventing memory leaks.
 *
 * @param {Object} events - The events module (jQuery event emitter)
 * @param {string|Array<string>|Object} eventName
 *   - string:  a single event name
 *   - array:   multiple event names sharing the same handler
 *   - object:  a map of { eventName: handler, ... } (handler param is ignored)
 * @param {Function} [handler] - The event handler (required when eventName is string or array)
 * @param {Array} [deps] - Optional dependency array; when deps change, the
 *   listener is re-registered. Defaults to [] (register once on mount).
 *
 * Usage examples:
 *
 *   // Single event
 *   useEventListener(events, 'filterChanged', function () { ... });
 *
 *   // Multiple events sharing a handler
 *   useEventListener(events, ['findEditorNext', 'findEditorPrev'], findHandler);
 *
 *   // Map of events (no shared handler needed)
 *   useEventListener(events, {
 *     uploadLogs: handleImport,
 *     consoleImportFile: function (_, file) { ... },
 *     consoleImportData: function (_, data) { ... }
 *   });
 *
 *   // With deps — re-subscribe when itemId changes
 *   useEventListener(events, 'itemChanged', handler, [itemId]);
 */
function useEventListener(events, eventName, handler, deps) {
  // Store latest handler in a ref to avoid re-subscribing on every render
  // when the caller passes an inline function.
  var handlerRef = React.useRef(handler);
  handlerRef.current = handler;

  var eventNameRef = React.useRef(eventName);
  eventNameRef.current = eventName;

  // Build effective dependency array.
  // Default to [] (mount-only) when deps is not provided.
  var effectDeps = deps || [];

  React.useEffect(function () {
    if (!events) {
      return;
    }

    var name = eventNameRef.current;
    var registrations = [];

    if (typeof name === 'string') {
      // Single event name + handler
      var wrapper = function () {
        return handlerRef.current.apply(null, arguments);
      };
      events.on(name, wrapper);
      registrations.push({ name: name, handler: wrapper });
    } else if (Array.isArray(name)) {
      // Array of event names sharing the same handler
      var wrapper2 = function () {
        return handlerRef.current.apply(null, arguments);
      };
      for (var i = 0; i < name.length; i++) {
        events.on(name[i], wrapper2);
        registrations.push({ name: name[i], handler: wrapper2 });
      }
    } else if (name && typeof name === 'object') {
      // Map of { eventName: handler }
      var keys = Object.keys(name);
      for (var j = 0; j < keys.length; j++) {
        var key = keys[j];
        var fn = name[key];
        if (typeof fn === 'function') {
          events.on(key, fn);
          registrations.push({ name: key, handler: fn });
        }
      }
    }

    return function () {
      for (var k = 0; k < registrations.length; k++) {
        events.off(registrations[k].name, registrations[k].handler);
      }
    };
  }, effectDeps); // eslint-disable-line react-hooks/exhaustive-deps
}

module.exports = useEventListener;

var $ = require('jquery');
var util = require('./util');

var auth = util.getQuery().authorization;

function createCgi(url, settings) {
  var self = this;
  if (typeof url == 'string') {
    url = { url: url };
  }
  settings = $.extend({ dataType: 'json' }, settings, url);
  url = url.url;
  var queue = [];
  var currentController;

  function cgiFn(data, callback, options) {
    var opts = { url: typeof url == 'function' ? url() : url };
    if (typeof data == 'function') {
      options = callback;
      callback = data;
      data = null;
    } else {
      opts.data = data;
    }

    options = $.extend(true, {}, settings, options, opts);
    if (currentController) {
      var mode = options.mode;
      if (mode == 'ignore') {
        return;
      }
      if (mode == 'cancel') {
        currentController.abort();
      } else if (mode == 'chain') {
        return queue.push([data, callback, options]);
      }
    }

    var called = false;
    var execCallback = function (data, xhr, em) {
      if (called) return;
      called = true;
      currentController = null;
      callback && callback.call(this, data, xhr, em);
      var args = queue.shift();
      args && cgiFn.apply(self, args);
    };

    var fetchUrl = options.url;
    if (auth && typeof fetchUrl === 'string') {
      fetchUrl += (fetchUrl.indexOf('?') === -1 ? '?' : '&') + 'authorization=' + auth;
    }

    var fetchOptions = {
      method: options.type || 'GET',
      headers: options.headers || {},
      credentials: 'same-origin'
    };

    if (options.data && Object.keys(options.data).length) {
      var method = (options.type || 'GET').toUpperCase();
      if (method === 'GET' || method === 'HEAD') {
        var qs = new URLSearchParams(options.data).toString();
        if (qs) {
          fetchUrl += (fetchUrl.indexOf('?') === -1 ? '?' : '&') + qs;
        }
      } else if (typeof options.data === 'string') {
        fetchOptions.body = options.data;
      } else if (options.contentType === 'application/x-www-form-urlencoded') {
        fetchOptions.body = new URLSearchParams(options.data).toString();
      } else if (options.contentType === 'application/json') {
        fetchOptions.body = JSON.stringify(options.data);
        fetchOptions.headers['Content-Type'] = 'application/json';
      } else {
        fetchOptions.body = new URLSearchParams(options.data).toString();
      }
    }

    currentController = new AbortController();
    fetchOptions.signal = currentController.signal;

    fetch(fetchUrl, fetchOptions)
      .then(function (response) {
        if (!response.ok) {
          var xhr = { status: response.status, statusText: response.statusText };
          throw xhr;
        }
        var status = response.status;
        if (options.dataType === 'json') {
          return response.json().then(function (data) {
            return { data: data, status: status };
          });
        }
        return response.text().then(function (data) {
          return { data: data, status: status };
        });
      })
      .then(
        function (result) {
          execCallback(result.data, { status: result.status });
        },
        function (err) {
          var xhr = { status: 0, statusText: err.message || 'Network Error' };
          if (err.name === 'AbortError') {
            xhr.statusText = 'abort';
            xhr.aborted = true;
          } else {
            xhr.errMsg = err.message || 'Network Error';
          }
          execCallback(false, xhr, xhr.statusText);
        }
      );

    return currentController;
  }

  return cgiFn;
}

function create(obj, settings) {
  var cgi = {};
  Object.keys(obj).forEach(function (name) {
    cgi[name] = createCgi(obj[name], settings);
  });
  return cgi;
}

module.exports = create;
module.exports.createCgi = createCgi;

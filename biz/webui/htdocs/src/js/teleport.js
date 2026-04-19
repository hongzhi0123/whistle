var $ = (window.jQuery = require('jquery'));
var React = require('react');
var { createPortal } = require('react-dom');

function Portal(props) {
  var container = React.useRef(null);

  React.useEffect(() => {
    var con = $(document.createElement('div'));
    container.current = con;

    con.hide();
    document.body.appendChild(con[0]);
  }, []);

  React.useEffect(() => {
    var className = props.className;
    if (container.current && container.current.attr('class') !== className) {
      container.current.removeClass();
      className && container.current.addClass(className);
    }
  }, [props.className]);

  React.useEffect(() => {
    return () => {
      if (container.current) {
        document.body.removeChild(container.current[0]);
      }
    };
  }, []);

  const show = () => {
    if (isVisible()) {
      return;
    }
    container.current.show('fast');
  };

  const isVisible = () => {
    return container.current.is(':visible');
  };

  const hide = () => {
    container.current.hide('fast');
  };

  const destroy = () => {
    hide();
    container.current && container.current.remove();
  };

  return container.current ? createPortal(props.children, container.current[0]) : null;
}


module.exports = Portal;

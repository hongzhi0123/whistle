require('../css/table.css');

function Table(props) {
  var head = props.head;
  var hasHead = Array.isArray(head) && head.length;
  var modal = props.modal || [];

  return (
    <table className="table w-table">
      {hasHead ? (
        <thead>
          <tr>
            {head.map(function (head) {
              return <th key={head}>{head}</th>;
            })}
          </tr>
        </thead>
      ) : (
        ''
      )}
      <tbody className="w-hover-body">
        {modal.map(function (list, i) {
          return (
            <tr key={i}>
              {list.map(function (value, j) {
                return <td key={i + '.' + j}>{value}</td>;
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}


module.exports = Table;

begin;
select plan(1);

select hasnt_column(
  'public', 'attempts', 'embedding',
  'answers are not embedded: nothing would read the vector'
);

select * from finish();
rollback;

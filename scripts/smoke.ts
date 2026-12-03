export function smoke(): 'ok' {
  return 'ok';
}

export function smokeTwo(): 'two' {
  return 'two';
}

export function smokeThree(): 'three' {
  throw new Error('not implemented');
}

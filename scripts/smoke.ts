export function smoke(): 'ok' {
  return 'ok';
}

export function smokeTwo(): 'two' {
  return 'two';
}

export function smokeThree(): 'three' {
  return 'three';
}

export function smokeFour(): 'four' {
  throw new Error('not implemented');
}

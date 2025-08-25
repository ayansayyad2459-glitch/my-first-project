
console.log("Login page script loaded!");

// Get the form element
const loginForm = document.getElementById('loginForm');

// Add an event listener for the form submission
loginForm.addEventListener('submit', (event) => {
    // Prevent the default form submission behavior
    event.preventDefault();

    // You can add your form handling logic here.
    // For example, get the values from the input fields:
    const email = document.getElementById('email-address').value;
    const password = document.getElementById('password').value;

    console.log('Attempting to log in with:');
    console.log('Email:', email);
    console.log('Password:', password);

    // Here you would typically send this data to a server
    // for authentication. For now, we'll just log it.
    
    // Example of showing a message (replace alert in a real app)
    // For now, we'll just log to the console as alerts are often blocked.
    console.log("Form submitted! (In a real app, this would log you in)");
});

// Secure Configuration - Update these values after running setup-auth.sh
const CONFIG = {
    region: 'ap-south-1',
    bucketName: 'goldscrapperbucket',
    
    // Cognito User Pool Configuration (UPDATE THESE)
    userPoolId: 'ap-south-1_ZTMBr1gLE', // From setup-auth.sh output
    userPoolClientId: '6b3h71aec9qfpdiqiq83bnhaa1', // From setup-auth.sh output
    identityPoolId: 'ap-south-1:d6bba79a-fe96-4866-9c7f-7a96b0e36711', // From setup-auth.sh output
    
    maxFileSize: 10 * 1024 * 1024, // 10MB limit
    allowedTypes: [
        'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/bmp', 'image/svg+xml', 'image/webp',
        'video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv', 'video/webm', 'video/mkv',
        'audio/mp3', 'audio/wav', 'audio/flac', 'audio/aac', 'audio/ogg', 'audio/m4a',
        'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain', 'application/rtf', 'text/csv',
        'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed', 'application/x-tar', 'application/gzip',
        'text/javascript', 'text/html', 'text/css', 'text/x-python', 'text/x-java-source', 'text/x-c++src', 'application/json'
    ]
};

// Check if we have the required SDKs
if (typeof AWS === 'undefined') {
    document.body.innerHTML = '<div style="padding: 50px; text-align: center; color: red;">AWS SDK not loaded. Please check your internet connection.</div>';
    throw new Error('AWS SDK not loaded');
}

if (typeof AmazonCognitoIdentity === 'undefined') {
    document.body.innerHTML = '<div style="padding: 50px; text-align: center; color: red;">Cognito SDK not loaded. Please check your internet connection.</div>';
    throw new Error('Cognito SDK not loaded');
}

// Initialize Cognito User Pool
const userPool = new AmazonCognitoIdentity.CognitoUserPool({
    UserPoolId: CONFIG.userPoolId,
    ClientId: CONFIG.userPoolClientId
});

class ImprovedS3Drive {
    constructor() {
        this.currentUser = null;
        this.s3 = null;
        this.allFiles = [];
        this.filteredFiles = [];
        this.currentPath = '';
        this.pathHistory = [];
        
        // Always start with authentication check
        this.checkAuthStatus();
    }

    checkAuthStatus() {
        console.log('Checking authentication status...');
        
        // Check if configuration is set up
        if (CONFIG.userPoolId.includes('XXXXXXXXX')) {
            this.showConfigError();
            return;
        }
        
        const currentUser = userPool.getCurrentUser();
        
        if (currentUser) {
            console.log('Found existing user, checking session...');
            currentUser.getSession((err, session) => {
                if (err) {
                    console.error('Session error:', err);
                    this.showLoginForm();
                    return;
                }
                
                if (session.isValid()) {
                    console.log('Valid session found, setting up credentials...');
                    this.currentUser = currentUser;
                    this.setupAWSCredentials(session);
                } else {
                    console.log('Invalid session, showing login form...');
                    this.showLoginForm();
                }
            });
        } else {
            console.log('No existing user, showing login form...');
            this.showLoginForm();
        }
    }

    showConfigError() {
        document.body.innerHTML = `
            <div style="
                min-height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                padding: 20px;
            ">
                <div style="
                    background: white;
                    padding: 40px;
                    border-radius: 16px;
                    box-shadow: 0 20px 40px rgba(0,0,0,0.1);
                    text-align: center;
                    max-width: 500px;
                ">
                    <h1 style="color: #6366f1; margin-bottom: 16px;">⚙️ Configuration Required</h1>
                    <p style="margin: 20px 0; color: #64748b;">
                        Please update the configuration in app-improved.js with your Cognito User Pool details.
                    </p>
                    <div style="
                        background: #f8fafc;
                        padding: 20px;
                        border-radius: 8px;
                        margin: 20px 0;
                        font-family: monospace;
                        text-align: left;
                        font-size: 0.9em;
                        border: 1px solid #e2e8f0;
                    ">
                        <strong>Update these values in app-improved.js:</strong><br><br>
                        userPoolId: 'your-actual-user-pool-id'<br>
                        userPoolClientId: 'your-actual-client-id'<br>
                        identityPoolId: 'your-actual-identity-pool-id'
                    </div>
                    <p style="color: #64748b; font-size: 0.9em;">
                        Run <code>./setup-auth.sh</code> to get these values.
                    </p>
                </div>
            </div>
        `;
    }

    setupAWSCredentials(session) {
        const idToken = session.getIdToken().getJwtToken();
        
        // Log session information
        const accessToken = session.getAccessToken();
        const refreshToken = session.getRefreshToken();
        
        console.log('=== SESSION INFORMATION ===');
        console.log('Access Token Expires:', new Date(accessToken.getExpiration() * 1000));
        console.log('ID Token Expires:', new Date(session.getIdToken().getExpiration() * 1000));
        console.log('Refresh Token Expires:', new Date(refreshToken.getExpiration() * 1000));
        
        // Calculate time until expiry
        const expiryTime = new Date(accessToken.getExpiration() * 1000);
        const timeUntilExpiry = Math.round((expiryTime - new Date()) / (1000 * 60)); // minutes
        
        console.log(`Session valid for ${timeUntilExpiry} more minutes`);
        console.log('===========================');
        
        AWS.config.region = CONFIG.region;
        AWS.config.credentials = new AWS.CognitoIdentityCredentials({
            IdentityPoolId: CONFIG.identityPoolId,
            Logins: {
                [`cognito-idp.${CONFIG.region}.amazonaws.com/${CONFIG.userPoolId}`]: idToken
            }
        });

        // Initialize S3 client
        this.s3 = new AWS.S3();

        // Refresh credentials and then initialize app
        AWS.config.credentials.refresh((error) => {
            if (error) {
                console.error('Credential refresh error:', error);
                this.showMessage('Authentication error. Please login again.', 'error');
                this.logout();
            } else {
                console.log('Credentials refreshed, initializing app...');
                this.initializeApp();
            }
        });
    }

    showLoginForm() {
        console.log('Showing login form...');
        document.body.innerHTML = `
            <div style="
                min-height: 100vh;
                background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%);
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                padding: 20px;
            ">
                <!-- Header -->
                <div style="text-align: center; padding: 40px 0; color: white;">
                    <h1 style="font-size: 3em; margin-bottom: 16px; font-weight: 700;">🌍 Prithvidrive</h1>
                    <p style="font-size: 1.2em; opacity: 0.9;">Secure Cloud Storage for Everyone</p>
                </div>

                <!-- Main Content -->
                <div style="
                    max-width: 1400px;
                    margin: 0 auto;
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 60px;
                    align-items: start;
                ">
                    <!-- Login Section (Left) -->
                    <div style="
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        min-height: 600px;
                    ">
                        <div style="
                            background: white;
                            border-radius: 16px;
                            padding: 40px;
                            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
                            width: 100%;
                            max-width: 400px;
                        ">
                            <div style="text-align: center; margin-bottom: 30px;">
                                <h2 style="color: #0ea5e9; margin-bottom: 8px; font-size: 1.8em; font-weight: 700;">Sign In to Continue</h2>
                                <p style="color: #64748b;">Access your secure cloud storage</p>
                            </div>
                            
                            <div id="loginForm" style="display: flex; flex-direction: column; gap: 16px;">
                                <input type="email" id="loginEmail" placeholder="Email address" required style="
                                    padding: 12px 16px;
                                    border: 1.5px solid #e2e8f0;
                                    border-radius: 8px;
                                    font-size: 1em;
                                    transition: border-color 0.3s ease;
                                ">
                                <input type="password" id="loginPassword" placeholder="Password" required style="
                                    padding: 12px 16px;
                                    border: 1.5px solid #e2e8f0;
                                    border-radius: 8px;
                                    font-size: 1em;
                                    transition: border-color 0.3s ease;
                                ">
                                <button onclick="improvedS3Drive.login()" style="
                                    background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
                                    color: white;
                                    border: none;
                                    padding: 12px 16px;
                                    border-radius: 8px;
                                    font-size: 1em;
                                    font-weight: 600;
                                    cursor: pointer;
                                    transition: transform 0.3s ease;
                                ">Sign In</button>
                            </div>
                            
                            <div id="newPasswordForm" style="display: none; flex-direction: column; gap: 16px;">
                                <h3 style="text-align: center; color: #1e293b; margin-bottom: 8px; font-weight: 600;">Set New Password</h3>
                                <p style="text-align: center; color: #64748b; font-size: 0.9em;">Please set a permanent password</p>
                                <input type="password" id="newPassword" placeholder="New password (min 8 chars)" required style="
                                    padding: 12px 16px;
                                    border: 1.5px solid #e2e8f0;
                                    border-radius: 8px;
                                    font-size: 1em;
                                    transition: border-color 0.3s ease;
                                ">
                                <button onclick="improvedS3Drive.setNewPassword()" style="
                                    background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
                                    color: white;
                                    border: none;
                                    padding: 12px 16px;
                                    border-radius: 8px;
                                    font-size: 1em;
                                    font-weight: 600;
                                    cursor: pointer;
                                    transition: transform 0.3s ease;
                                ">Set Password</button>
                            </div>
                            
                            <div id="authMessages" style="margin-top: 20px;"></div>
                        </div>
                    </div>

                    <!-- Pricing Section (Right) -->
                    <div>
                        <h2 style="text-align: center; color: white; font-size: 2.2em; margin-bottom: 40px; font-weight: 700;">Choose Your Plan</h2>
                        <div style="display: flex; flex-direction: column; gap: 24px;">
                            
                            <!-- Starter Plan -->
                            <div style="
                                background: white;
                                border-radius: 12px;
                                padding: 24px;
                                transition: transform 0.3s ease;
                                border: 2px solid transparent;
                            " onmouseover="this.style.transform='translateX(-8px)'; this.style.borderColor='#0ea5e9'" 
                               onmouseout="this.style.transform='translateX(0)'; this.style.borderColor='transparent'">
                                <div style="display: flex; justify-content: space-between; align-items: center;">
                                    <div>
                                        <h3 style="font-size: 1.3em; margin-bottom: 8px; color: #0f172a; font-weight: 700;">Starter</h3>
                                        <p style="color: #64748b; font-size: 0.9em;">Perfect for individuals</p>
                                    </div>
                                    <div style="text-align: right;">
                                        <div style="font-size: 1.8em; font-weight: 800; color: #0ea5e9;">₹99<span style="font-size: 0.5em; color: #64748b;">/month</span></div>
                                    </div>
                                </div>
                                <ul style="list-style: none; padding: 0; margin: 16px 0 0 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                                    <li style="color: #475569; font-size: 0.85em;">✓ 5 GB Storage</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Basic Management</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Email Support</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Standard Security</li>
                                </ul>
                                <button onclick="improvedS3Drive.selectPlan('Starter', '₹99/month')" style="
                                    width: 100%;
                                    background: #f8fafc;
                                    color: #0f172a;
                                    border: 1px solid #e2e8f0;
                                    padding: 10px 16px;
                                    border-radius: 8px;
                                    font-size: 0.9em;
                                    font-weight: 600;
                                    cursor: pointer;
                                    transition: all 0.2s ease;
                                    margin-top: 16px;
                                " onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f8fafc'">
                                    Choose Plan
                                </button>
                            </div>

                            <!-- Professional Plan -->
                            <div style="
                                background: white;
                                border-radius: 12px;
                                padding: 24px;
                                transition: transform 0.3s ease;
                                border: 3px solid #0ea5e9;
                                position: relative;
                                box-shadow: 0 8px 30px rgba(14, 165, 233, 0.3);
                            " onmouseover="this.style.transform='translateX(-8px)'" 
                               onmouseout="this.style.transform='translateX(0)'">
                                <div style="
                                    position: absolute;
                                    top: -12px;
                                    right: 24px;
                                    background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
                                    color: white;
                                    padding: 4px 16px;
                                    border-radius: 20px;
                                    font-size: 0.75em;
                                    font-weight: 600;
                                ">Most Popular</div>
                                <div style="display: flex; justify-content: space-between; align-items: center;">
                                    <div>
                                        <h3 style="font-size: 1.3em; margin-bottom: 8px; color: #0f172a; font-weight: 700;">Professional</h3>
                                        <p style="color: #64748b; font-size: 0.9em;">Best for small teams</p>
                                    </div>
                                    <div style="text-align: right;">
                                        <div style="font-size: 1.8em; font-weight: 800; color: #0ea5e9;">₹299<span style="font-size: 0.5em; color: #64748b;">/month</span></div>
                                    </div>
                                </div>
                                <ul style="list-style: none; padding: 0; margin: 16px 0 0 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                                    <li style="color: #475569; font-size: 0.85em;">✓ 50 GB Storage</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Advanced Management</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Priority Support</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Enhanced Security</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Team Collaboration</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ API Access</li>
                                </ul>
                                <button onclick="improvedS3Drive.selectPlan('Professional', '₹299/month')" style="
                                    width: 100%;
                                    background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
                                    color: white;
                                    border: none;
                                    padding: 10px 16px;
                                    border-radius: 8px;
                                    font-size: 0.9em;
                                    font-weight: 600;
                                    cursor: pointer;
                                    transition: all 0.2s ease;
                                    margin-top: 16px;
                                " onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">
                                    Choose Plan
                                </button>
                            </div>

                            <!-- Enterprise Plan -->
                            <div style="
                                background: white;
                                border-radius: 12px;
                                padding: 24px;
                                transition: transform 0.3s ease;
                                border: 2px solid transparent;
                            " onmouseover="this.style.transform='translateX(-8px)'; this.style.borderColor='#0ea5e9'" 
                               onmouseout="this.style.transform='translateX(0)'; this.style.borderColor='transparent'">
                                <div style="display: flex; justify-content: space-between; align-items: center;">
                                    <div>
                                        <h3 style="font-size: 1.3em; margin-bottom: 8px; color: #0f172a; font-weight: 700;">Enterprise</h3>
                                        <p style="color: #64748b; font-size: 0.9em;">For large organizations</p>
                                    </div>
                                    <div style="text-align: right;">
                                        <div style="font-size: 1.8em; font-weight: 800; color: #0ea5e9;">₹999<span style="font-size: 0.5em; color: #64748b;">/month</span></div>
                                    </div>
                                </div>
                                <ul style="list-style: none; padding: 0; margin: 16px 0 0 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                                    <li style="color: #475569; font-size: 0.85em;">✓ 500 GB Storage</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Full Features</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ 24/7 Support</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Advanced Security</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Custom Integrations</li>
                                    <li style="color: #475569; font-size: 0.85em;">✓ Dedicated Manager</li>
                                </ul>
                                <button onclick="improvedS3Drive.selectPlan('Enterprise', '₹999/month')" style="
                                    width: 100%;
                                    background: #f8fafc;
                                    color: #0f172a;
                                    border: 1px solid #e2e8f0;
                                    padding: 10px 16px;
                                    border-radius: 8px;
                                    font-size: 0.9em;
                                    font-weight: 600;
                                    cursor: pointer;
                                    transition: all 0.2s ease;
                                    margin-top: 16px;
                                " onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f8fafc'">
                                    Choose Plan
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Contact Section -->
                <div style="
                    max-width: 1400px;
                    margin: 40px auto 0 auto;
                    text-align: center;
                    color: white;
                    padding: 0 20px;
                ">
                    <div style="
                        background: rgba(255, 255, 255, 0.1);
                        backdrop-filter: blur(10px);
                        border-radius: 12px;
                        padding: 24px;
                        border: 1px solid rgba(255, 255, 255, 0.2);
                    ">
                        <h3 style="margin-bottom: 16px; font-size: 1.2em; font-weight: 600;">Need Help with Subscription?</h3>
                        <div style="
                            display: grid;
                            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
                            gap: 20px;
                            margin-top: 16px;
                        ">
                            <div>
                                <strong>📧 Email</strong><br>
                                <a href="mailto:darshan.gohel619@gmail.com" style="color: #60a5fa; text-decoration: none;">darshan.gohel619@gmail.com</a>
                            </div>
                            <div>
                                <strong>📱 WhatsApp</strong><br>
                                <a href="https://wa.me/919974700761" target="_blank" style="color: #60a5fa; text-decoration: none;">+91 99747 00761</a>
                            </div>
                            <div>
                                <strong>💬 Support</strong><br>
                                <span style="color: #cbd5e1;">Available 9 AM - 6 PM IST</span>
                            </div>
                        </div>
                        <p style="margin-top: 16px; font-size: 0.9em; opacity: 0.8;">
                            Contact us for custom plans, bulk discounts, or any subscription queries.
                        </p>
                    </div>
                </div>
            </div>
            
            <style>
                input:focus {
                    outline: none !important;
                    border-color: #0ea5e9 !important;
                    box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.1) !important;
                }
                
                button:hover {
                    transform: translateY(-1px) !important;
                }

                @media (max-width: 1024px) {
                    div[style*="grid-template-columns: 1fr 1fr"] {
                        grid-template-columns: 1fr !important;
                        gap: 40px !important;
                    }
                }
            </style>
        `;
        
        // Focus on email input
        setTimeout(() => {
            const emailInput = document.getElementById('loginEmail');
            if (emailInput) emailInput.focus();
        }, 100);
    }

    showAuthMessage(message, type) {
        const container = document.getElementById('authMessages');
        if (container) {
            const bgColor = type === 'success' ? '#dcfce7' : '#fee2e2';
            const textColor = type === 'success' ? '#166534' : '#991b1b';
            const borderColor = type === 'success' ? '#bbf7d0' : '#fecaca';
            
            container.innerHTML = `
                <div style="
                    padding: 12px 16px;
                    border-radius: 8px;
                    margin: 12px 0;
                    text-align: center;
                    background: ${bgColor};
                    color: ${textColor};
                    border: 1px solid ${borderColor};
                    font-size: 0.9em;
                    font-weight: 500;
                ">${message}</div>
            `;
        }
    }

    login() {
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
            this.showAuthMessage('Please enter both email and password', 'error');
            return;
        }

        this.showAuthMessage('Signing in...', 'success');

        const authenticationDetails = new AmazonCognitoIdentity.AuthenticationDetails({
            Username: email,
            Password: password
        });

        const cognitoUser = new AmazonCognitoIdentity.CognitoUser({
            Username: email,
            Pool: userPool
        });

        cognitoUser.authenticateUser(authenticationDetails, {
            onSuccess: (session) => {
                console.log('Login successful');
                this.currentUser = cognitoUser;
                this.setupAWSCredentials(session);
            },
            onFailure: (err) => {
                console.error('Login error:', err);
                this.showAuthMessage(err.message || 'Login failed', 'error');
            },
            newPasswordRequired: (userAttributes, requiredAttributes) => {
                console.log('New password required');
                this.tempUser = cognitoUser;
                document.getElementById('loginForm').style.display = 'none';
                document.getElementById('newPasswordForm').style.display = 'flex';
                this.showAuthMessage('Please set a new password', 'success');
            }
        });
    }

    setNewPassword() {
        const newPassword = document.getElementById('newPassword').value;

        if (!newPassword || newPassword.length < 8) {
            this.showAuthMessage('Password must be at least 8 characters', 'error');
            return;
        }

        this.showAuthMessage('Setting new password...', 'success');

        this.tempUser.completeNewPasswordChallenge(newPassword, {}, {
            onSuccess: (session) => {
                console.log('Password set successfully');
                this.currentUser = this.tempUser;
                this.setupAWSCredentials(session);
            },
            onFailure: (err) => {
                console.error('Password set error:', err);
                this.showAuthMessage(err.message || 'Failed to set password', 'error');
            }
        });
    }

    initializeApp() {
        console.log('Initializing main app...');
        this.createAppStructure();
    }

    createAppStructure() {
        document.body.innerHTML = `
            <div class="container">
                <div class="header">
                    <button onclick="improvedS3Drive.logout()" style="
                        position: absolute;
                        top: 32px;
                        right: 40px;
                        background: rgba(255,255,255,0.15);
                        color: white;
                        border: 1px solid rgba(255,255,255,0.3);
                        padding: 8px 16px;
                        border-radius: 8px;
                        cursor: pointer;
                        font-weight: 500;
                        font-size: 0.85em;
                        z-index: 10;
                        transition: all 0.2s ease;
                        backdrop-filter: blur(10px);
                    " onmouseover="this.style.background='rgba(255,255,255,0.25)'; this.style.transform='translateY(-1px)'" 
                       onmouseout="this.style.background='rgba(255,255,255,0.15)'; this.style.transform='translateY(0)'">
                        Logout
                    </button>
                    <h1>🌍 Prithvidrive</h1>
                    <p>Your secure cloud storage solution</p>
                </div>
                <div class="navbar">
                    <div class="navbar-title">
                        <h3>File Manager</h3>
                    </div>
                    <button class="create-folder-btn" onclick="improvedS3Drive.showCreateFolderDialog()">
                        📁+ New Folder
                    </button>
                </div>
                <div class="main-content">
                    <div class="left-panel">
                        <div class="upload-section" id="uploadSection">
                            <div class="upload-icon">☁️</div>
                            <h3>Drop files or click to upload</h3>
                            <p>Maximum: 10MB per file</p>
                            <input type="file" id="fileInput" class="file-input" multiple>
                            <button class="upload-btn" onclick="document.getElementById('fileInput').click()">Choose Files</button>
                            <div class="progress-bar" id="progressBar">
                                <div class="progress-fill" id="progressFill"></div>
                            </div>
                        </div>
                        <div id="messages"></div>
                        <div class="file-stats" id="fileStats">
                            <span>📁 0 files</span>
                            <span>💾 0 Bytes total</span>
                        </div>
                    </div>
                    <div class="right-panel">
                        <div class="files-section">
                            <div class="section-header">
                                <div class="breadcrumb" id="breadcrumb">
                                    <span class="breadcrumb-item" onclick="improvedS3Drive.navigateToPath('')">📁 Home</span>
                                </div>
                                <h2 class="section-title">
                                    <span>📁</span>
                                    <span>Your Files</span>
                                </h2>
                            </div>
                            <div id="filesContainer">
                                <div class="loading">
                                    <div class="spinner"></div>
                                    <p>Loading your files...</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Create Folder Modal -->
            <div id="createFolderModal" class="modal" style="display: none;">
                <div class="modal-content">
                    <h3>Create New Folder</h3>
                    <input type="text" id="folderNameInput" placeholder="Folder name" maxlength="50">
                    <div class="modal-actions">
                        <button onclick="improvedS3Drive.hideCreateFolderDialog()" class="cancel-btn">Cancel</button>
                        <button onclick="improvedS3Drive.createFolder()" class="create-btn">Create</button>
                    </div>
                </div>
            </div>
        `;
        
        this.initializeS3Drive();
    }

    initializeS3Drive() {
        console.log('Initializing S3 Drive functionality...');
        this.initializeEventListeners();
        this.loadFiles();
    }

    initializeEventListeners() {
        const uploadSection = document.getElementById('uploadSection');
        const fileInput = document.getElementById('fileInput');

        if (uploadSection && fileInput) {
            uploadSection.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadSection.classList.add('dragover');
            });

            uploadSection.addEventListener('dragleave', (e) => {
                e.preventDefault();
                uploadSection.classList.remove('dragover');
            });

            uploadSection.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadSection.classList.remove('dragover');
                const files = Array.from(e.dataTransfer.files);
                this.handleFiles(files);
            });

            fileInput.addEventListener('change', (e) => {
                const files = Array.from(e.target.files);
                this.handleFiles(files);
            });
        }
    }

    setupFilters() {
        const filterButtons = document.querySelectorAll('.filter-btn');
        filterButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                filterButtons.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentView = e.target.dataset.filter;
                this.loadFiles();
            });
        });
    }

    async handleFiles(files) {
        if (files.length === 0) return;
        
        this.showProgress();
        this.showMessage('Uploading files...', 'success');
        
        let successCount = 0;
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            try {
                if (file.size > CONFIG.maxFileSize) {
                    this.showMessage(`${file.name} is too large (max 10MB)`, 'error');
                    continue;
                }
                
                await this.uploadFile(file);
                successCount++;
                this.updateProgress((i + 1) / files.length * 100);
            } catch (error) {
                console.error('Upload failed:', error);
                this.showMessage(`Failed to upload ${file.name}`, 'error');
            }
        }
        
        this.hideProgress();
        
        if (successCount > 0) {
            this.showMessage(`Successfully uploaded ${successCount} file(s)`, 'success');
            this.loadFiles();
        }
        
        document.getElementById('fileInput').value = '';
    }

    navigateToFolder(folderKey) {
        // Extract path from folder key, removing trailing slash
        const pathWithoutPrefix = folderKey.replace('personal-drive/', '').replace(/\/$/, '');
        this.currentPath = pathWithoutPrefix;
        console.log('Navigating to path:', this.currentPath);
        this.loadFiles();
    }

    navigateToPath(path) {
        this.currentPath = path;
        this.loadFiles();
    }

    updateBreadcrumb() {
        const breadcrumb = document.getElementById('breadcrumb');
        if (!breadcrumb) return;

        let html = '<span class="breadcrumb-item" onclick="improvedS3Drive.navigateToPath(\'\')">📁 Home</span>';
        
        if (this.currentPath) {
            const pathParts = this.currentPath.split('/').filter(p => p);
            let currentPath = '';
            
            pathParts.forEach((part, index) => {
                currentPath += (currentPath ? '/' : '') + part;
                html += ` <span class="breadcrumb-separator">></span> `;
                html += `<span class="breadcrumb-item" onclick="improvedS3Drive.navigateToPath('${currentPath}')">${part}</span>`;
            });
        }
        
        breadcrumb.innerHTML = html;
    }

    getFolderName(key) {
        const parts = key.split('/').filter(p => p);
        return parts[parts.length - 1];
    }

    async deleteFolder(key, folderName) {
        if (!confirm(`Delete folder "${folderName}" and all its contents?`)) return;
        
        try {
            // List all objects in the folder
            const params = {
                Bucket: CONFIG.bucketName,
                Prefix: key
            };
            
            const data = await this.s3.listObjectsV2(params).promise();
            
            if (data.Contents && data.Contents.length > 0) {
                // Delete all objects in the folder
                const deleteParams = {
                    Bucket: CONFIG.bucketName,
                    Delete: {
                        Objects: data.Contents.map(obj => ({ Key: obj.Key }))
                    }
                };
                
                await this.s3.deleteObjects(deleteParams).promise();
            }
            
            this.showMessage(`Deleted folder "${folderName}"`, 'success');
            this.loadFiles();
        } catch (error) {
            console.error('Delete folder failed:', error);
            this.showMessage(`Failed to delete folder "${folderName}"`, 'error');
        }
    }

    async uploadFile(file) {
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const basePath = this.currentPath ? `personal-drive/${this.currentPath}` : 'personal-drive';
        const key = `${basePath}/${cleanName}_${timestamp}`;
        
        const params = {
            Bucket: CONFIG.bucketName,
            Key: key,
            Body: file,
            ContentType: file.type || 'application/octet-stream',
            Metadata: {
                'original-name': file.name,
                'upload-date': new Date().toISOString()
            }
        };

        return this.s3.upload(params).promise();
    }

    getFileCategory(fileName, mimeType) {
        const extension = fileName.split('.').pop().toLowerCase();
        
        if (mimeType && mimeType.startsWith('image/')) return 'images';
        if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'].includes(extension)) return 'images';
        
        if (mimeType && mimeType.startsWith('video/')) return 'videos';
        if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv'].includes(extension)) return 'videos';
        
        if (mimeType && (mimeType.includes('document') || mimeType.includes('pdf') || mimeType.includes('text'))) return 'documents';
        if (['pdf', 'doc', 'docx', 'txt', 'rtf', 'xls', 'xlsx', 'ppt', 'pptx', 'csv'].includes(extension)) return 'documents';
        
        return 'others';
    }

    async loadFiles() {
        try {
            const prefix = this.currentPath ? `personal-drive/${this.currentPath}/` : 'personal-drive/';
            console.log('Loading files with prefix:', prefix);
            
            const params = {
                Bucket: CONFIG.bucketName,
                Prefix: prefix,
                Delimiter: '/'
            };

            const data = await this.s3.listObjectsV2(params).promise();
            console.log('S3 response:', data);
            
            // Get folders (common prefixes)
            const folders = (data.CommonPrefixes || []).map(prefixObj => ({
                Key: prefixObj.Prefix,
                Size: 0,
                LastModified: new Date(),
                isFolder: true
            }));
            
            // Get files in current directory only (exclude the folder marker itself)
            const files = (data.Contents || []).filter(file => 
                file.Key !== prefix && !file.Key.endsWith('/') && file.Size > 0
            );
            
            console.log('Found folders:', folders.length, 'Found files:', files.length);
            
            this.allFiles = [...folders, ...files];
            this.filteredFiles = this.allFiles;
            
            this.displayFiles(this.filteredFiles);
            this.updateFileStats(files); // Only count files, not folders
            this.updateBreadcrumb();
        } catch (error) {
            console.error('Failed to load files:', error);
            this.showMessage('Failed to load files', 'error');
        }
    }

    displayFiles(files) {
        const container = document.getElementById('filesContainer');
        if (!container) return;
        
        if (files.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📂</div>
                    <h3>No files found</h3>
                    <p>Upload some files to get started!</p>
                </div>
            `;
            return;
        }

        // Create list view
        const fileList = document.createElement('div');
        fileList.className = 'file-list';

        // Add header
        fileList.innerHTML = `
            <div class="file-list-header">
                <div>Preview</div>
                <div>Name</div>
                <div>Size</div>
                <div class="file-date">Date</div>
                <div>Actions</div>
            </div>
        `;

        // Add files
        files.forEach(file => {
            if (file.isFolder) {
                const folderName = this.getFolderName(file.Key);
                const fileItem = document.createElement('div');
                fileItem.className = 'file-item folder-item';
                
                fileItem.innerHTML = `
                    <div class="file-preview">
                        <div class="folder-icon">📁</div>
                    </div>
                    <div class="file-name folder-name" title="${folderName}">${folderName}</div>
                    <div class="file-size">—</div>
                    <div class="file-date">—</div>
                    <div class="file-actions">
                        <span class="action-link delete-link" onclick="improvedS3Drive.deleteFolder('${file.Key}', '${folderName}')" title="Delete">Delete</span>
                    </div>
                `;
                
                fileItem.addEventListener('click', () => {
                    this.navigateToFolder(file.Key);
                });
                
                fileList.appendChild(fileItem);
            } else {
                const fileName = this.getOriginalFileName(file.Key);
                const fileSize = this.formatFileSize(file.Size);
                const uploadDate = new Date(file.LastModified).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric'
                });
                
                const fileItem = document.createElement('div');
                fileItem.className = 'file-item';
                
                fileItem.innerHTML = `
                    <div class="file-preview">${this.getFilePreview(file.Key, fileName)}</div>
                    <div class="file-name" title="${fileName}">${fileName}</div>
                    <div class="file-size">${fileSize}</div>
                    <div class="file-date">${uploadDate}</div>
                    <div class="file-actions">
                        <span class="action-link" onclick="improvedS3Drive.downloadFile('${file.Key}', '${fileName}')" title="Download">Download</span>
                        <span class="action-link delete-link" onclick="improvedS3Drive.deleteFile('${file.Key}', '${fileName}')" title="Delete">Delete</span>
                    </div>
                `;
                
                fileList.appendChild(fileItem);
            }
        });

        container.innerHTML = '';
        container.appendChild(fileList);
    }

    getOriginalFileName(key) {
        const parts = key.split('/');
        const fileName = parts[parts.length - 1];
        
        // Remove timestamp from filename for display
        const match = fileName.match(/^(.+)_\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/);
        if (match) {
            return match[1];
        }
        
        return fileName;
    }

    async downloadFile(key, fileName) {
        try {
            const url = this.s3.getSignedUrl('getObject', {
                Bucket: CONFIG.bucketName,
                Key: key,
                Expires: 3600
            });

            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            this.showMessage(`Downloading ${fileName}...`, 'success');
        } catch (error) {
            console.error('Download failed:', error);
            this.showMessage(`Failed to download ${fileName}`, 'error');
        }
    }

    async getFileLink(key, fileName) {
        try {
            const url = `https://${CONFIG.bucketName}.s3.${CONFIG.region}.amazonaws.com/${key}`;
            
            // Copy to clipboard
            await navigator.clipboard.writeText(url);
            this.showMessage(`Link copied to clipboard for ${fileName}`, 'success');
        } catch (error) {
            console.error('Failed to copy link:', error);
            // Fallback: show the link in a prompt
            const url = `https://${CONFIG.bucketName}.s3.${CONFIG.region}.amazonaws.com/${key}`;
            prompt('Copy this link:', url);
        }
    }

    async deleteFile(key, fileName) {
        if (!confirm(`Delete ${fileName}?`)) return;
        
        try {
            await this.s3.deleteObject({
                Bucket: CONFIG.bucketName,
                Key: key
            }).promise();
            
            this.showMessage(`Deleted ${fileName}`, 'success');
            this.loadFiles();
        } catch (error) {
            console.error('Delete failed:', error);
            this.showMessage(`Failed to delete ${fileName}`, 'error');
        }
    }

    selectPlan(planName, planPrice) {
        const currentDate = new Date().toLocaleDateString('en-IN');
        const currentTime = new Date().toLocaleTimeString('en-IN');
        
        const emailSubject = `New Prithvidrive Subscription Request - ${planName} Plan`;
        const emailBody = `Dear Admin,

A new subscription request has been received for Prithvidrive.

SUBSCRIPTION DETAILS:
- Plan Selected: ${planName}
- Price: ${planPrice}
- Request Date: ${currentDate}
- Request Time: ${currentTime}

CUSTOMER INFORMATION:
- Email: [Customer will provide during login]
- Status: Pending Approval

NEXT STEPS:
1. Contact customer for payment details
2. Set up their account with ${planName} plan features
3. Send welcome email with login instructions

Please process this request at your earliest convenience.

Best regards,
Prithvidrive System`;

        // Show confirmation
        const userConfirmed = confirm(`You selected the ${planName} plan (${planPrice}).\n\nClick OK to send subscription request to our admin team.`);
        
        if (userConfirmed) {
            // Try Gmail compose URL first
            const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=darshan.gohel619@gmail.com&su=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
            
            // Open Gmail compose
            const gmailWindow = window.open(gmailUrl, '_blank');
            
            // Check if popup was blocked and provide fallback
            setTimeout(() => {
                if (!gmailWindow || gmailWindow.closed) {
                    // Fallback to mailto
                    const mailtoLink = `mailto:darshan.gohel619@gmail.com?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
                    window.location.href = mailtoLink;
                }
                
                // Show backup instructions
                alert(`Email opened! If it didn't work, please manually email:\n\nTo: darshan.gohel619@gmail.com\nSubject: ${emailSubject}\n\nMention: ${planName} plan (${planPrice})\n\nOur team will contact you shortly!`);
            }, 1000);
        }
    }

    showPricing() {
        const modal = document.getElementById('pricingModal');
        modal.style.display = 'flex';
    }

    hidePricing() {
        const modal = document.getElementById('pricingModal');
        modal.style.display = 'none';
    }

    showCreateFolderDialog() {
        const modal = document.getElementById('createFolderModal');
        const input = document.getElementById('folderNameInput');
        modal.style.display = 'flex';
        input.focus();
        input.value = '';
    }

    hideCreateFolderDialog() {
        const modal = document.getElementById('createFolderModal');
        modal.style.display = 'none';
    }

    async createFolder() {
        const folderName = document.getElementById('folderNameInput').value.trim();
        
        if (!folderName) {
            this.showMessage('Please enter a folder name', 'error');
            return;
        }

        if (!/^[a-zA-Z0-9-_\s]+$/.test(folderName)) {
            this.showMessage('Folder name can only contain letters, numbers, spaces, hyphens, and underscores', 'error');
            return;
        }

        try {
            const basePath = this.currentPath ? `personal-drive/${this.currentPath}` : 'personal-drive';
            const key = `${basePath}/${folderName.replace(/\s+/g, '-')}/`;
            
            const params = {
                Bucket: CONFIG.bucketName,
                Key: key,
                Body: '',
                ContentType: 'application/x-directory'
            };

            await this.s3.upload(params).promise();
            
            this.showMessage(`Folder "${folderName}" created successfully`, 'success');
            this.hideCreateFolderDialog();
            this.loadFiles();
        } catch (error) {
            console.error('Failed to create folder:', error);
            this.showMessage('Failed to create folder', 'error');
        }
    }

    updateFileStats(files) {
        const stats = document.getElementById('fileStats');
        if (!stats) return;
        
        const totalSize = files.reduce((sum, file) => sum + file.Size, 0);
        stats.innerHTML = `
            <span>📁 ${files.length} files</span>
            <span>💾 ${this.formatFileSize(totalSize)} total</span>
        `;
    }

    getFilePreview(key, fileName) {
        const extension = fileName.split('.').pop().toLowerCase();
        const isImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(extension);
        
        if (isImage) {
            const imageUrl = `https://${CONFIG.bucketName}.s3.${CONFIG.region}.amazonaws.com/${key}`;
            
            return `<img src="${imageUrl}" alt="${fileName}" class="file-thumbnail" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                    <div class="file-icon-fallback" style="display:none;">${this.getFileIcon(fileName)}</div>`;
        }
        
        // For non-images, show enhanced icon with file type
        const icon = this.getFileIcon(fileName);
        const fileType = extension.toUpperCase();
        
        return `<div class="file-type-preview">
                    <div class="file-icon-large">${icon}</div>
                    <div class="file-extension">${fileType}</div>
                </div>`;
    }

    getFileIcon(fileName) {
        const extension = fileName.split('.').pop().toLowerCase();
        
        const iconMap = {
            // Images
            'jpg': '🖼️', 'jpeg': '🖼️', 'png': '🖼️', 'gif': '🖼️', 'bmp': '🖼️', 'svg': '🖼️', 'webp': '🖼️',
            // Videos
            'mp4': '🎥', 'avi': '🎥', 'mov': '🎥', 'wmv': '🎥', 'flv': '🎥', 'webm': '🎥', 'mkv': '🎥',
            // Audio
            'mp3': '🎵', 'wav': '🎵', 'flac': '🎵', 'aac': '🎵', 'ogg': '🎵', 'm4a': '🎵',
            // Documents
            'pdf': '📄', 'doc': '📝', 'docx': '📝', 'txt': '📝', 'rtf': '📝',
            'xls': '📊', 'xlsx': '📊', 'csv': '📊',
            'ppt': '📊', 'pptx': '📊',
            // Archives
            'zip': '🗜️', 'rar': '🗜️', '7z': '🗜️', 'tar': '🗜️', 'gz': '🗜️',
            // Code
            'js': '💻', 'html': '💻', 'css': '💻', 'py': '💻', 'java': '💻', 'cpp': '💻', 'c': '💻', 'json': '💻'
        };

        return iconMap[extension] || '📄';
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    showProgress() {
        const progressBar = document.getElementById('progressBar');
        if (progressBar) progressBar.style.display = 'block';
    }

    hideProgress() {
        const progressBar = document.getElementById('progressBar');
        const progressFill = document.getElementById('progressFill');
        if (progressBar) progressBar.style.display = 'none';
        if (progressFill) progressFill.style.width = '0%';
    }

    updateProgress(percentage) {
        const progressFill = document.getElementById('progressFill');
        if (progressFill) progressFill.style.width = percentage + '%';
    }

    logout() {
        console.log('Logging out...');
        
        // Sign out from Cognito
        if (this.currentUser) {
            this.currentUser.signOut();
        }
        
        // Clear AWS credentials
        AWS.config.credentials = null;
        
        // Reset instance variables
        this.currentUser = null;
        this.s3 = null;
        this.allFiles = [];
        this.filteredFiles = [];
        
        // Show login form
        this.showLoginForm();
    }

    showMessage(text, type) {
        const container = document.getElementById('messages');
        if (!container) return;
        
        const message = document.createElement('div');
        message.className = `message ${type}`;
        message.textContent = text;
        
        container.appendChild(message);
        
        setTimeout(() => {
            if (message.parentNode) {
                message.parentNode.removeChild(message);
            }
        }, 5000);
    }
}

// Initialize the improved application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, initializing improved S3 Drive...');
    window.improvedS3Drive = new ImprovedS3Drive();
});

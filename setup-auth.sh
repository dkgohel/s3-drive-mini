#!/bin/bash

# Secure S3 Drive Authentication Setup
# This script creates Cognito User Pool for authenticated access only

set -e

# Configuration
REGION="ap-south-1"
USER_POOL_NAME="PersonalS3DriveUsers"
USER_POOL_CLIENT_NAME="S3DriveWebClient"
IDENTITY_POOL_NAME="PersonalDriveAuthenticatedPool"

echo "🔐 Setting up secure authentication for S3 Drive..."

# Create Cognito User Pool
echo "👥 Creating Cognito User Pool..."
USER_POOL_ID=$(aws cognito-idp create-user-pool \
    --pool-name $USER_POOL_NAME \
    --policies '{
        "PasswordPolicy": {
            "MinimumLength": 8,
            "RequireUppercase": true,
            "RequireLowercase": true,
            "RequireNumbers": true,
            "RequireSymbols": false
        }
    }' \
    --auto-verified-attributes email \
    --username-attributes email \
    --verification-message-template '{
        "DefaultEmailOption": "CONFIRM_WITH_CODE",
        "EmailSubject": "Your S3 Drive verification code",
        "EmailMessage": "Your verification code for S3 Drive is {####}"
    }' \
    --query 'UserPool.Id' \
    --output text)

echo "✅ User Pool created: $USER_POOL_ID"

# Create User Pool Client
echo "📱 Creating User Pool Client..."
USER_POOL_CLIENT_ID=$(aws cognito-idp create-user-pool-client \
    --user-pool-id $USER_POOL_ID \
    --client-name $USER_POOL_CLIENT_NAME \
    --no-generate-secret \
    --explicit-auth-flows ALLOW_USER_SRP_AUTH ALLOW_REFRESH_TOKEN_AUTH \
    --query 'UserPoolClient.ClientId' \
    --output text)

echo "✅ User Pool Client created: $USER_POOL_CLIENT_ID"

# Create Identity Pool for authenticated users
echo "🆔 Creating Identity Pool for authenticated users..."
IDENTITY_POOL_ID=$(aws cognito-identity create-identity-pool \
    --identity-pool-name $IDENTITY_POOL_NAME \
    --no-allow-unauthenticated-identities \
    --cognito-identity-providers ProviderName=cognito-idp.$REGION.amazonaws.com/$USER_POOL_ID,ClientId=$USER_POOL_CLIENT_ID \
    --query 'IdentityPoolId' \
    --output text)

echo "✅ Identity Pool created: $IDENTITY_POOL_ID"

# Create IAM role for authenticated users
echo "👤 Creating IAM role for authenticated users..."

# Trust policy for authenticated Cognito users
cat > auth-trust-policy.json << EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Principal": {
                "Federated": "cognito-identity.amazonaws.com"
            },
            "Action": "sts:AssumeRoleWithWebIdentity",
            "Condition": {
                "StringEquals": {
                    "cognito-identity.amazonaws.com:aud": "$IDENTITY_POOL_ID"
                },
                "ForAnyValue:StringLike": {
                    "cognito-identity.amazonaws.com:amr": "authenticated"
                }
            }
        }
    ]
}
EOF

# Create the authenticated role
AUTH_ROLE_NAME="PersonalDrive_Auth_Role"
aws iam create-role \
    --role-name $AUTH_ROLE_NAME \
    --assume-role-policy-document file://auth-trust-policy.json

# Create policy for authenticated S3 access
cat > auth-s3-policy.json << EOF
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Action": [
                "s3:GetObject",
                "s3:PutObject",
                "s3:DeleteObject"
            ],
            "Resource": "arn:aws:s3:::goldscrapperbucket/personal-drive/*"
        },
        {
            "Effect": "Allow",
            "Action": [
                "s3:ListBucket"
            ],
            "Resource": "arn:aws:s3:::goldscrapperbucket",
            "Condition": {
                "StringLike": {
                    "s3:prefix": "personal-drive/*"
                }
            }
        }
    ]
}
EOF

# Attach policy to authenticated role
aws iam put-role-policy \
    --role-name $AUTH_ROLE_NAME \
    --policy-name AuthenticatedS3AccessPolicy \
    --policy-document file://auth-s3-policy.json

# Get role ARN
AUTH_ROLE_ARN=$(aws iam get-role --role-name $AUTH_ROLE_NAME --query 'Role.Arn' --output text)

# Set identity pool roles (only authenticated)
aws cognito-identity set-identity-pool-roles \
    --identity-pool-id $IDENTITY_POOL_ID \
    --roles authenticated=$AUTH_ROLE_ARN

# Create your admin user
echo "👨‍💼 Creating admin user..."
read -p "Enter your email address: " ADMIN_EMAIL
read -s -p "Enter temporary password (min 8 chars, uppercase, lowercase, number): " TEMP_PASSWORD
echo

aws cognito-idp admin-create-user \
    --user-pool-id $USER_POOL_ID \
    --username "$ADMIN_EMAIL" \
    --user-attributes Name=email,Value="$ADMIN_EMAIL" Name=email_verified,Value=true \
    --temporary-password "$TEMP_PASSWORD" \
    --message-action SUPPRESS

echo "✅ Admin user created: $ADMIN_EMAIL"

# Clean up temporary files
rm -f auth-trust-policy.json auth-s3-policy.json

echo ""
echo "🎉 Secure authentication setup complete!"
echo ""
echo "📋 Configuration Summary:"
echo "  User Pool ID: $USER_POOL_ID"
echo "  User Pool Client ID: $USER_POOL_CLIENT_ID"
echo "  Identity Pool ID: $IDENTITY_POOL_ID"
echo "  Admin Email: $ADMIN_EMAIL"
echo ""
echo "📝 Next Steps:"
echo "1. Update app-secure.js with these values:"
echo "   userPoolId: '$USER_POOL_ID'"
echo "   userPoolClientId: '$USER_POOL_CLIENT_ID'"
echo "   identityPoolId: '$IDENTITY_POOL_ID'"
echo ""
echo "2. Replace app.js with app-secure.js"
echo "3. Deploy to S3 + CloudFront"
echo ""
echo "🔑 Login Details:"
echo "  Email: $ADMIN_EMAIL"
echo "  Temporary Password: [You entered this]"
echo "  You'll be prompted to set a permanent password on first login"
echo ""
echo "💡 To add more users later:"
echo "   aws cognito-idp admin-create-user --user-pool-id $USER_POOL_ID --username user@example.com --user-attributes Name=email,Value=user@example.com --temporary-password TempPass123"

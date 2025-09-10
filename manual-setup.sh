#!/bin/bash

# Manual Setup Script for Personal S3 Drive
# Since you already have bucket policy and CORS configured

set -e

BUCKET_NAME="goldscrapperbucket"
REGION="us-east-1"
IDENTITY_POOL_NAME="PersonalDriveIdentityPool"

echo "🔐 Creating Cognito Identity Pool..."

# Create Cognito Identity Pool
IDENTITY_POOL_ID=$(aws cognito-identity create-identity-pool \
    --identity-pool-name $IDENTITY_POOL_NAME \
    --allow-unauthenticated-identities \
    --query 'IdentityPoolId' \
    --output text)

echo "✅ Identity Pool created: $IDENTITY_POOL_ID"

# Create IAM role for unauthenticated users
echo "👤 Creating IAM role..."

# Trust policy for Cognito
cat > trust-policy.json << EOF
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
                    "cognito-identity.amazonaws.com:amr": "unauthenticated"
                }
            }
        }
    ]
}
EOF

# Create the role
ROLE_NAME="PersonalDrive_Unauth_Role"
aws iam create-role \
    --role-name $ROLE_NAME \
    --assume-role-policy-document file://trust-policy.json

echo "✅ IAM role created: $ROLE_NAME"

# Create policy for S3 access
cat > s3-policy.json << EOF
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
            "Resource": "arn:aws:s3:::$BUCKET_NAME/personal-drive/*"
        },
        {
            "Effect": "Allow",
            "Action": [
                "s3:ListBucket"
            ],
            "Resource": "arn:aws:s3:::$BUCKET_NAME",
            "Condition": {
                "StringLike": {
                    "s3:prefix": "personal-drive/*"
                }
            }
        }
    ]
}
EOF

# Attach policy to role
aws iam put-role-policy \
    --role-name $ROLE_NAME \
    --policy-name S3AccessPolicy \
    --policy-document file://s3-policy.json

echo "✅ S3 policy attached to role"

# Get role ARN
ROLE_ARN=$(aws iam get-role --role-name $ROLE_NAME --query 'Role.Arn' --output text)

# Set identity pool roles
aws cognito-identity set-identity-pool-roles \
    --identity-pool-id $IDENTITY_POOL_ID \
    --roles unauthenticated=$ROLE_ARN

echo "✅ Identity pool roles configured"

# Update the configuration in app.js
echo "📝 Updating app.js configuration..."
sed -i.bak "s/us-east-1:xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx/$IDENTITY_POOL_ID/g" app.js

# Clean up temporary files
rm -f trust-policy.json s3-policy.json app.js.bak

echo ""
echo "🎉 Setup Complete!"
echo ""
echo "📋 Configuration Summary:"
echo "  Bucket Name: $BUCKET_NAME"
echo "  Region: $REGION"
echo "  Identity Pool ID: $IDENTITY_POOL_ID"
echo "  Role ARN: $ROLE_ARN"
echo ""
echo "✅ Your bucket policy and CORS are already configured correctly"
echo "✅ Cognito Identity Pool created and configured"
echo "✅ IAM role created with proper S3 permissions"
echo "✅ app.js updated with your Identity Pool ID"
echo ""
echo "🌐 Ready to use! Open index.html in your browser"
echo ""
echo "🗑️  To clean up later, run: ./cleanup-aws.sh"

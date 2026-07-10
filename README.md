# Turf Management System

A full-stack turf booking platform that allows users to browse turfs, book available slots, manage their bookings, and lets admins manage turfs, slots, and booking approvals.

## Features

### User Features
- User registration and login
- Browse available turfs with pricing and location
- View turf details and available time slots
- Book one or more consecutive hourly slots
- View booking history and cancel bookings
- JWT-based authentication and protected routes

### Admin Features
- Admin login with role-based access
- Create, update, and deactivate turfs
- Create and manage time slots for each turf
- View all bookings across users
- Approve or reject bookings
- View dashboard statistics such as total users, bookings, turfs, and pending requests

## Workflow

1. A user registers or logs in.
2. The user opens the turf catalog and selects a turf.
3. The system shows available time slots for the chosen date.
4. The user books a slot, and the backend validates availability.
5. The booking is stored with a pending status until the admin approves it.
6. Admins can review bookings and approve or reject them.
7. If a booking is cancelled or rejected, the related slots are released automatically.

## Architecture

The project follows a simple three-tier architecture:

- Frontend: Static HTML, CSS, and JavaScript files under the frontend folder
- Backend: Node.js server with custom routing, controllers, middleware, and models
- Database: MongoDB with Mongoose schemas for users, turfs, slots, and bookings

## Project Structure

- frontend/ - user-facing pages and client-side scripts
- backend/ - server, routes, controllers, middleware, models, and utilities
- backend/config - database connection setup
- backend/models - MongoDB schemas
- backend/controllers - business logic for auth, turf, booking, and admin actions

## Mermaid Diagrams

### Workflow Diagram

```mermaid
flowchart TD
    A[User Registers or Logs In] --> B[Browse Turfs]
    B --> C[Select Turf and Date]
    C --> D[View Available Slots]
    D --> E[Book Slot]
    E --> F[Booking Pending]
    F --> G[Admin Approves or Rejects]
    G --> H[Booking Confirmed or Cancelled]
```

### Architecture Diagram

```mermaid
flowchart LR
    U[User] --> F[Frontend Pages]
    A[Admin] --> F
    F --> B[Backend API]
    B --> C[Auth Controller]
    B --> D[Booking Controller]
    B --> E[Admin Controller]
    C --> M[(MongoDB)]
    D --> M
    E --> M
    M --> S[Users / Turfs / Slots / Bookings]
```

## Getting Started

### Prerequisites
- Node.js
- MongoDB

### Installation
```bash
npm install
```

### Environment Setup
Create a .env file in the project root with:

```env
PORT=*
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

### Run the Application
```bash
npm start
```

### Seed Admin User
```bash
npm run seed
```

## Notes

- The backend uses JWT for authentication.
- Booking creation uses transactional logic to prevent double booking.
- The app serves the frontend statically from the backend server.

#include <GL/glut.h>
#include <cstdlib>

// =====================================================
// SMARTLIB - COMPUTER GRAPHICS
// Individual Book Movement
// =====================================================

float scale = 1.0f;

// Currently selected book
int selectedBook = 0;

// Five books
float bookX[5] =
{
    -0.70f,
    -0.45f,
    -0.20f,
     0.10f,
     0.35f
};

float bookY[5] =
{
    -0.50f,
    -0.50f,
    -0.50f,
    -0.50f,
    -0.50f
};


// =====================================================
// DRAW BOOK
// =====================================================

void drawBook(
    float x,
    float y,
    float width,
    float height,
    bool selected
)
{
    // Book
    glColor3f(
        0.20f,
        0.45f,
        0.80f
    );

    glBegin(GL_QUADS);

    glVertex2f(
        x,
        y
    );

    glVertex2f(
        x + width,
        y
    );

    glVertex2f(
        x + width,
        y + height
    );

    glVertex2f(
        x,
        y + height
    );

    glEnd();


    // Highlight selected book
    if (selected)
    {
        glColor3f(
            1.0f,
            1.0f,
            0.0f
        );

        glLineWidth(3.0f);

        glBegin(GL_LINE_LOOP);

        glVertex2f(
            x - 0.01f,
            y - 0.01f
        );

        glVertex2f(
            x + width + 0.01f,
            y - 0.01f
        );

        glVertex2f(
            x + width + 0.01f,
            y + height + 0.01f
        );

        glVertex2f(
            x - 0.01f,
            y + height + 0.01f
        );

        glEnd();
    }
}


// =====================================================
// DISPLAY
// =====================================================

void display()
{
    glClear(GL_COLOR_BUFFER_BIT);

    glPushMatrix();

    // Global zoom
    glScalef(
        scale,
        scale,
        1.0f
    );


    // =================================================
    // SHELVES
    // =================================================

    glColor3f(
        0.45f,
        0.25f,
        0.10f
    );

    glBegin(GL_QUADS);

    // Bottom shelf
    glVertex2f(
        -0.85f,
        -0.60f
    );

    glVertex2f(
         0.85f,
        -0.60f
    );

    glVertex2f(
         0.85f,
        -0.50f
    );

    glVertex2f(
        -0.85f,
        -0.50f
    );


    // Top shelf
    glVertex2f(
        -0.85f,
         0.0f
    );

    glVertex2f(
         0.85f,
         0.0f
    );

    glVertex2f(
         0.85f,
         0.10f
    );

    glVertex2f(
        -0.85f,
         0.10f
    );

    glEnd();


    // =================================================
    // BOOKS
    // =================================================

    for (int i = 0; i < 5; i++)
    {
        drawBook(
            bookX[i],
            bookY[i],
            0.14f,
            0.45f,
            i == selectedBook
        );
    }


    glPopMatrix();

    glutSwapBuffers();
}


// =====================================================
// KEYBOARD CONTROLS
// =====================================================

void keyboard(
    unsigned char key,
    int,
    int
)
{
    // Select books
    if (key >= '1' && key <= '5')
    {
        selectedBook =
            key - '1';
    }


    // Move selected book left
    if (key == 'a' || key == 'A')
    {
        bookX[selectedBook] -= 0.05f;
    }


    // Move selected book right
    if (key == 'd' || key == 'D')
    {
        bookX[selectedBook] += 0.05f;
    }


    // Move selected book to upper shelf
    if (key == 'w' || key == 'W')
    {
        bookY[selectedBook] =
            0.10f;
    }


    // Move selected book to lower shelf
    if (key == 's' || key == 'S')
    {
        bookY[selectedBook] =
            -0.50f;
    }


    // Zoom in
    if (key == '+')
    {
        scale += 0.05f;
    }


    // Zoom out
    if (
        key == '-' &&
        scale > 0.20f
    )
    {
        scale -= 0.05f;
    }


    // ESC
    if (key == 27)
    {
        exit(0);
    }


    glutPostRedisplay();
}


// =====================================================
// MAIN
// =====================================================

int main(
    int argc,
    char** argv
)
{
    glutInit(
        &argc,
        argv
    );

    glutInitDisplayMode(
        GLUT_DOUBLE |
        GLUT_RGB
    );

    glutInitWindowSize(
        800,
        600
    );

    glutCreateWindow(
        "SMARTLIB - Computer Graphics"
    );

    glClearColor(
        0.07f,
        0.10f,
        0.16f,
        1.0f
    );

    glutDisplayFunc(
        display
    );

    glutKeyboardFunc(
        keyboard
    );

    glutMainLoop();

    return 0;
}